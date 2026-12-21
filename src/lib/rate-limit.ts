import "server-only";
import { prisma } from "./db";

export interface RateLimitResult { allowed: boolean; remaining: number; retryAfter: number }

/**
 * DB-backed fixed-window limiter (no external dependency). Falls back to an
 * in-process map when the DB is unavailable so public endpoints never fail open.
 */
const memory = new Map<string, { count: number; windowStart: number }>();

export async function rateLimit(key: string, limit: number, windowSeconds: number): Promise<RateLimitResult> {
  const now = Date.now();
  try {
    const bucket = await prisma.rateLimitBucket.findUnique({ where: { key } });
    if (!bucket || bucket.windowStart.getTime() + windowSeconds * 1000 <= now) {
      await prisma.rateLimitBucket.upsert({
        where: { key },
        create: { key, count: 1, windowStart: new Date(now), expiresAt: new Date(now + windowSeconds * 1000) },
        update: { count: 1, windowStart: new Date(now), expiresAt: new Date(now + windowSeconds * 1000) },
      });
      return { allowed: true, remaining: limit - 1, retryAfter: 0 };
    }
    const allowed = bucket.count < limit;
    if (allowed) await prisma.rateLimitBucket.update({ where: { key }, data: { count: { increment: 1 } } });
    return {
      allowed,
      remaining: Math.max(0, limit - bucket.count - 1),
      retryAfter: allowed ? 0 : Math.ceil((bucket.windowStart.getTime() + windowSeconds * 1000 - now) / 1000),
    };
  } catch {
    const entry = memory.get(key);
    if (!entry || entry.windowStart + windowSeconds * 1000 <= now) {
      memory.set(key, { count: 1, windowStart: now });
      return { allowed: true, remaining: limit - 1, retryAfter: 0 };
    }
    const allowed = entry.count < limit;
    if (allowed) entry.count += 1;
    return { allowed, remaining: Math.max(0, limit - entry.count), retryAfter: allowed ? 0 : windowSeconds };
  }
}

export function clientIp(headersLike: Headers): string {
  return headersLike.get("x-forwarded-for")?.split(",")[0]?.trim() ?? headersLike.get("x-real-ip") ?? "unknown";
}
