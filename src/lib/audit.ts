import "server-only";
import { prisma } from "./db";

export async function audit(params: {
  businessId: string;
  actorType: "owner" | "staff" | "system" | "customer";
  actorId?: string;
  action: string;
  targetType: string;
  targetId?: string;
  metadata?: Record<string, unknown>;
  ip?: string;
}) {
  await prisma.auditLog.create({
    data: {
      businessId: params.businessId,
      actorType: params.actorType,
      actorId: params.actorId ?? null,
      action: params.action,
      targetType: params.targetType,
      targetId: params.targetId ?? null,
      metadata: (params.metadata ?? {}) as object,
      ip: params.ip ?? null,
    },
  });
}
