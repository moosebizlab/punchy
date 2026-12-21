import { describe, it, expect } from "vitest";
import { applyAction, canScan, cooldownRemaining, computeState, emptyState, rewardReady, type TxLike } from "../src/lib/rewards";

const now = 1_700_000_000_000;
const stampRules = { type: "STAMP" as const, stampsRequired: 10 };
const pointsRules = { type: "POINTS" as const, pointsPerVisit: 10, rewardTiers: [{ points: 100, name: "Free coffee" }] };

const tx = (over: Partial<TxLike> & Pick<TxLike, "type" | "amount" | "balanceAfter" | "createdAt" | "id">): TxLike => ({ ...over });

describe("welcome stamp does not start the cooldown", () => {
  it("counts the stamp but keeps lastScanAt null", () => {
    const now = Date.now();
    const s = computeState([{ id: "w1", type: "STAMP", amount: 1, balanceAfter: 1, createdAt: new Date(now), metadata: { welcome: true } }]);
    expect(s.stamps).toBe(1);
    expect(s.lastScanAt).toBeNull();
    expect(canScan(s, now, 3600)).toBe(true);
  });
});

describe("reward state machine", () => {
  it("accumulates stamps and caps at the required count", () => {
    const r = applyAction({ rules: stampRules, state: { ...emptyState(), stamps: 9 }, action: "STAMP", now, cooldownSeconds: 0 });
    expect(r.ok).toBe(true);
    expect(r.state.stamps).toBe(10);
    expect(rewardReady(stampRules, r.state)).toBe(true);
    const r2 = applyAction({ rules: stampRules, state: r.state, action: "STAMP", now: now + 1000, cooldownSeconds: 0 });
    expect(r2.state.stamps).toBe(10);
  });

  it("resets stamps after redemption", () => {
    const r = applyAction({ rules: stampRules, state: { ...emptyState(), stamps: 10 }, action: "REDEEM", now, cooldownSeconds: 0 });
    expect(r.ok).toBe(true);
    expect(r.state.stamps).toBe(0);
    expect(r.state.redemptions).toBe(1);
    expect(r.transaction?.balanceAfter).toBe(0);
  });

  it("refuses to redeem with nothing earned", () => {
    expect(applyAction({ rules: stampRules, state: emptyState(), action: "REDEEM", now, cooldownSeconds: 0 }).error).toBe("NOTHING_TO_REDEEM");
    expect(applyAction({ rules: pointsRules, state: { ...emptyState(), points: 99 }, action: "REDEEM", now, cooldownSeconds: 0 }).error).toBe("NOTHING_TO_REDEEM");
  });

  it("spends the highest affordable points tier", () => {
    const r = applyAction({ rules: pointsRules, state: { ...emptyState(), points: 140 }, action: "REDEEM", now, cooldownSeconds: 0 });
    expect(r.state.points).toBe(40);
    expect(r.state.redemptions).toBe(1);
  });

  it("enforces the anti-abuse cooldown between scans of the same customer", () => {
    const state = { ...emptyState(), lastScanAt: now };
    expect(canScan(state, now + 5_000, 20)).toBe(false);
    expect(cooldownRemaining(state, now + 5_000, 20)).toBe(15_000);
    expect(canScan(state, now + 20_000, 20)).toBe(true);
    expect(applyAction({ rules: stampRules, state, action: "STAMP", now: now + 5_000, cooldownSeconds: 20 }).error).toBe("COOLDOWN");
  });

  it("ignores voided transactions when computing state", () => {
    const rows: TxLike[] = [
      tx({ id: "1", type: "STAMP", amount: 1, balanceAfter: 1, createdAt: new Date(now) }),
      tx({ id: "2", type: "STAMP", amount: 1, balanceAfter: 2, createdAt: new Date(now + 1), voidedBy: "staff1" }),
      tx({ id: "3", type: "VOID", amount: 0, balanceAfter: 0, createdAt: new Date(now + 2) }),
    ];
    const state = computeState(rows);
    expect(state.stamps).toBe(1);
    expect(state.lastTransactionId).toBe("3");
  });

  it("rejects invalid actions, amounts and static membership cards", () => {
    expect(applyAction({ rules: stampRules, state: emptyState(), action: "POINTS", now, cooldownSeconds: 0 }).error).toBe("INVALID_ACTION");
    expect(applyAction({ rules: stampRules, state: emptyState(), action: "STAMP", amount: 0, now, cooldownSeconds: 0 }).error).toBe("INVALID_AMOUNT");
    expect(applyAction({ rules: { type: "MEMBERSHIP" }, state: emptyState(), action: "STAMP", now, cooldownSeconds: 0 }).error).toBe("MEMBERSHIP_STATIC");
  });
});
