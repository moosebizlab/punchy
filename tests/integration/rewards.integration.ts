/**
 * Integration test against a real Postgres (run with: npm run test:integration).
 * Verifies transactional writes, idempotency, cooldown, tenant isolation, audit logs,
 * redeem and void — the critical reward logic that must never double-stamp.
 */
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { recordAction, stateForSerial } from "../../src/lib/rewards-db";
import { computeState } from "../../src/lib/rewards";

const prisma = new PrismaClient();
const suffix = randomUUID().slice(0, 8);

async function makeTenant(name: string) {
  const trialEndsAt = new Date(Date.now() + 7 * 86_400_000);
  return prisma.business.create({
    data: {
      name, slug: `${name.toLowerCase()}-${suffix}`, defaultLocale: "en", trialEndsAt,
      subscription: { create: { plan: "PRO", status: "TRIALING", trialEndsAt } },
      cards: { create: { name: "Test card", slug: `card-${name}-${suffix}`, type: "STAMP",
        design: { brandColor: "#FF3D7F" },
        rules: { type: "STAMP", stampsRequired: 2, pointsPerVisit: 1, rewardTiers: [] },
      } },
      customers: { create: { name: `Customer ${name}`, email: `${name}-${suffix}@test.local`, preferredLocale: "en" } },
    },
    include: { cards: true, customers: true },
  });
}

async function main() {
  const a = await makeTenant("A");
  const b = await makeTenant("B");
  // CardText rows carry their own businessId, so create them explicitly.
  for (const t of [a, b]) {
    await prisma.cardText.create({ data: { businessId: t.id, cardId: t.cards[0].id, locale: "en", headerTitle: "Test", rewardDescription: "Reward", terms: "Terms" } });
  }
  const serialA = `PNC-ITEST-A-${suffix}`;
  const serialB = `PNC-ITEST-B-${suffix}`;
  await prisma.pass.create({
    data: { businessId: a.id, customerId: a.customers[0].id, cardId: a.cards[0].id, walletType: "WEB", serialNumber: serialA, authTokenHash: "x" },
  });
  await prisma.pass.create({
    data: { businessId: b.id, customerId: b.customers[0].id, cardId: b.cards[0].id, walletType: "WEB", serialNumber: serialB, authTokenHash: "x" },
  });

  // 1. Idempotency: the same key twice must create exactly ONE transaction.
  const key = `idem-${suffix}`;
  const first = await recordAction({ businessId: a.id, serialNumber: serialA, action: "STAMP", idempotencyKey: key });
  const second = await recordAction({ businessId: a.id, serialNumber: serialA, action: "STAMP", idempotencyKey: key });
  assert.equal(first.ok, true, "first action must succeed");
  assert.equal(second.idempotentHit, true, "retry must be an idempotent hit");
  const count = await prisma.transaction.count({ where: { businessId: a.id, idempotencyKey: key } });
  assert.equal(count, 1, "no double-stamping on retries");

  // 2. Cooldown: a different key within 20s must be refused.
  const cooled = await recordAction({ businessId: a.id, serialNumber: serialA, action: "STAMP", idempotencyKey: `cool-${suffix}` });
  assert.equal(cooled.error, "COOLDOWN", "anti-abuse cooldown blocks a second immediate scan");

  // 3. Tenant isolation: A cannot act on B's serial, and B's rows stay untouched.
  const cross = await recordAction({ businessId: a.id, serialNumber: serialB, action: "STAMP", idempotencyKey: `cross-${suffix}` });
  assert.equal(cross.ok, false);
  assert.equal(cross.error, "NOT_FOUND", "tenant isolation: cross-business serial is invisible");
  assert.equal(await prisma.transaction.count({ where: { businessId: b.id } }), 0, "other tenant got no transactions");

  // 4. Audit log is written for the reward action, scoped to A.
  const audits = await prisma.auditLog.findMany({ where: { businessId: a.id, action: "STAMP" } });
  assert.equal(audits.length, 1, "audit trail recorded");

  // Backdate to bypass the cooldown, then redeem and void.
  await prisma.transaction.updateMany({ where: { businessId: a.id }, data: { createdAt: new Date(Date.now() - 120_000) } });
  const secondStamp = await recordAction({ businessId: a.id, serialNumber: serialA, action: "STAMP", idempotencyKey: `stamp2-${suffix}` });
  assert.equal(secondStamp.ok, true);
  const beforeRedeem = await stateForSerial(a.id, serialA);
  assert.equal(beforeRedeem?.stamps, 2, "balance reached the reward threshold");
  await prisma.transaction.updateMany({ where: { businessId: a.id }, data: { createdAt: new Date(Date.now() - 120_000) } });
  const redeem = await recordAction({ businessId: a.id, serialNumber: serialA, action: "REDEEM", idempotencyKey: `redeem-${suffix}` });
  assert.equal(redeem.ok, true, "reward redeemable");
  assert.equal((await stateForSerial(a.id, serialA))?.stamps, 0, "stamps reset after redemption");

  // 5. VOID marks the last transaction voidedBy.
  const voided = await recordAction({ businessId: a.id, serialNumber: serialA, action: "VOID", idempotencyKey: `void-${suffix}` });
  assert.equal(voided.ok, true, "void succeeded");
  const voidRows = await prisma.transaction.findMany({ where: { businessId: a.id, voidedBy: { not: null } } });
  assert.ok(voidRows.length >= 1, "last action was voided");

  // Sanity: computeState agrees with the DB aggregate.
  const rows = await prisma.transaction.findMany({ where: { businessId: a.id, customerId: a.customers[0].id }, orderBy: { createdAt: "asc" } });
  // Voiding the redeem restores the pre-redemption balance; the state machine must agree.
  assert.equal(computeState(rows as never).stamps, 2, "state machine agrees with stored transactions");

  console.log("integration: PASS (idempotency, cooldown, tenant isolation, audit, redeem, void)");
}

main()
  .catch((error) => { console.error("integration: FAIL", error); process.exitCode = 1; })
  .finally(async () => {
    await prisma.business.deleteMany({ where: { slug: { endsWith: suffix } } });
    await prisma.$disconnect();
  });
