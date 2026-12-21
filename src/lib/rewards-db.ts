import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { entitlements } from "@/lib/entitlements";
import { applyAction, canScan, computeState, DEFAULT_COOLDOWN_SECONDS, type ActionType, type CardRules, type RewardState, type TxLike } from "@/lib/rewards";
import { audit } from "@/lib/audit";
import { notifyPassUpdate } from "@/lib/wallet";
import { logger } from "@/lib/logger";

export interface RecordActionResult {
  ok: boolean;
  idempotentHit?: boolean;
  error?: "NOT_FOUND" | "READ_ONLY" | "COOLDOWN" | "NOTHING_TO_REDEEM" | "INVALID_ACTION" | "INVALID_AMOUNT" | "MEMBERSHIP_STATIC" | "NOTHING_TO_VOID" | "CONFLICT";
  state?: RewardState;
  transactionId?: string;
  serialNumber?: string;
  response?: Record<string, unknown>;
}

/**
 * Transactional reward write. Idempotency key + unique DB constraint + cooldown
 * + AuditLog guarantee no double-stamping, even under concurrent retries.
 */
export async function recordAction(params: {
  businessId: string;
  serialNumber: string;
  action: ActionType;
  amount?: number;
  idempotencyKey: string;
  staffId?: string | null;
  locationId?: string | null;
  ip?: string;
}): Promise<RecordActionResult> {
  const existing = await prisma.transaction.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
  if (existing) {
    return { ok: true, idempotentHit: true, transactionId: existing.id, serialNumber: params.serialNumber };
  }

  let result: RecordActionResult = { ok: false, error: "CONFLICT" };
  const MAX_ATTEMPTS = 3;
  for (let attempt = 1; attempt <= MAX_ATTEMPTS; attempt++) {
    try {
      result = await prisma.$transaction(async (tx) => {
      const business = await tx.business.findFirst({ where: { id: params.businessId }, include: { subscription: true } });
      if (!business) return { ok: false, error: "NOT_FOUND" } as RecordActionResult;
      const sub = business.subscription;
      const ent = entitlements({
        plan: (sub?.plan ?? "PRO") as "STARTER" | "GROWTH" | "PRO" | "ELITE",
        status: (sub?.status ?? "TRIALING") as "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED",
        trialEndsAt: sub?.trialEndsAt,
        pastDueSince: sub?.pastDueSince,
        graceDays: Number(process.env.STRIPE_GRACE_DAYS ?? 7),
      });
      if (!ent.canReward) return { ok: false, error: "READ_ONLY" } as RecordActionResult;

      const pass = await tx.pass.findFirst({ where: { businessId: params.businessId, serialNumber: params.serialNumber }, include: { card: true } });
      if (!pass) return { ok: false, error: "NOT_FOUND" } as RecordActionResult;

      const rows = await tx.transaction.findMany({
        where: { businessId: params.businessId, customerId: pass.customerId, cardId: pass.cardId },
        orderBy: { createdAt: "asc" },
      });
      const state = computeState(rows as unknown as TxLike[]);
      const rules = (pass.card.rules ?? {}) as unknown as CardRules;
      const now = Date.now();

      if (params.action === "VOID") {
        const last = [...rows].reverse().find((r) => !r.voidedBy && r.type !== "VOID");
        if (!last) return { ok: false, error: "NOTHING_TO_VOID" } as RecordActionResult;
        await tx.transaction.update({ where: { id: last.id }, data: { voidedBy: params.staffId ?? "system" } });
        const voidRow = await tx.transaction.create({
          data: {
            businessId: params.businessId, customerId: pass.customerId, cardId: pass.cardId,
            passId: pass.id, staffId: params.staffId ?? null, locationId: params.locationId ?? null,
            type: "VOID", amount: 0, balanceAfter: 0,
            idempotencyKey: params.idempotencyKey, metadata: { voids: last.id } as Prisma.InputJsonValue,
          },
        });
        await auditInTx(tx, {
          businessId: params.businessId, action: "VOID", actorId: params.staffId,
          targetId: last.id, ip: params.ip, metadata: { voidRow: voidRow.id },
        });
        return { ok: true, transactionId: voidRow.id, serialNumber: params.serialNumber, response: { voided: last.id } };
      }

      const applied = applyAction({ rules, state, action: params.action, amount: params.amount, now, cooldownSeconds: Math.min(86_400, Math.max(DEFAULT_COOLDOWN_SECONDS, Number(rules.cooldownMinutes ?? 0) * 60)) });
      if (!applied.ok) return { ok: false, error: applied.error } as RecordActionResult;
      const created = await tx.transaction.create({
        data: {
          businessId: params.businessId, customerId: pass.customerId, cardId: pass.cardId,
          passId: pass.id, staffId: params.staffId ?? null, locationId: params.locationId ?? null,
          type: params.action, amount: applied.transaction?.amount ?? params.amount ?? 1,
          balanceAfter: applied.transaction?.balanceAfter ?? 0,
          idempotencyKey: params.idempotencyKey,
        },
      });
      await tx.pass.update({ where: { id: pass.id }, data: { lastUpdatedAt: new Date(now) } });
      await auditInTx(tx, {
        businessId: params.businessId, action: params.action, actorId: params.staffId,
        targetId: created.id, ip: params.ip,
        metadata: { serial: params.serialNumber, idempotencyKey: params.idempotencyKey, balanceAfter: applied.transaction?.balanceAfter },
      });
      return {
        ok: true, state: applied.state, transactionId: created.id, serialNumber: params.serialNumber,
        response: { balanceAfter: applied.transaction?.balanceAfter, stamps: applied.state.stamps, points: applied.state.points },
      };
      }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable, timeout: 10000 });
      break;
    } catch (error) {
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
        const hit = await prisma.transaction.findUnique({ where: { idempotencyKey: params.idempotencyKey } });
        if (hit) return { ok: true, idempotentHit: true, transactionId: hit.id, serialNumber: params.serialNumber };
      }
      // P2034 = serializable write conflict / deadlock (common when a wallet push
      // updates the same pass concurrently). Retry the whole transaction safely.
      if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034" && attempt < MAX_ATTEMPTS) {
        await new Promise((resolve) => setTimeout(resolve, 40 * attempt));
        continue;
      }
      logger.error("rewards.record_failed", { businessId: params.businessId, error: String(error) });
      return { ok: false, error: "CONFLICT" };
    }
  }

  if (result.ok && !result.idempotentHit && result.serialNumber) {
    // Outside the transaction: wallet push is best-effort and never blocks the write.
    void notifyPassUpdate(result.serialNumber);
  }
  return result;
}

function auditInTx(tx: Prisma.TransactionClient, p: {
  businessId: string; action: string; actorId?: string | null; targetId?: string; ip?: string; metadata?: Record<string, unknown>;
}) {
  return tx.auditLog.create({
    data: {
      businessId: p.businessId, actorType: p.actorId ? "staff" : "system", actorId: p.actorId ?? null,
      action: p.action, targetType: "Transaction", targetId: p.targetId ?? null,
      metadata: (p.metadata ?? {}) as Prisma.InputJsonValue, ip: p.ip ?? null,
    },
  });
}

export async function stateForSerial(businessId: string, serialNumber: string): Promise<RewardState | null> {
  const pass = await prisma.pass.findFirst({ where: { businessId, serialNumber } });
  if (!pass) return null;
  const rows = await prisma.transaction.findMany({ where: { businessId, customerId: pass.customerId, cardId: pass.cardId }, orderBy: { createdAt: "asc" } });
  return computeState(rows as unknown as TxLike[]);
}

export { canScan };
