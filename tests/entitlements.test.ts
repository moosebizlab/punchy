import { describe, it, expect } from "vitest";
import { entitlements, withinCap, hasFeature } from "../src/lib/entitlements";
import { PLANS } from "../src/lib/plans";

const now = new Date("2026-12-21T12:00:00Z");
const day = 86_400_000;

describe("entitlements — the central plan authority", () => {
  it("grants full Pro-level access during a trial", () => {
    const e = entitlements({ plan: "STARTER", status: "TRIALING", trialEndsAt: new Date(now.getTime() + 5 * day), now });
    expect(e.effectivePlan).toBe("PRO");
    expect(e.caps.cards).toBe(PLANS.PRO.caps.cards);
    expect(e.canReward).toBe(true);
    expect(e.isTrial).toBe(true);
    expect(e.showTrialBanner).toBe(true);
    expect(e.trialDaysLeft).toBe(5);
    expect(e.showReactivatePrompt).toBe(false);
  });

  it("expires a trial whose end date has passed even before the webhook lands", () => {
    const e = entitlements({ plan: "PRO", status: "TRIALING", trialEndsAt: new Date(now.getTime() - day), now });
    expect(e.readOnly).toBe(true);
    expect(e.canReward).toBe(false);
    expect(e.showReactivatePrompt).toBe(true);
  });

  it("enforces Starter's 100-customer cap", () => {
    const e = entitlements({ plan: "STARTER", status: "ACTIVE", now });
    expect(withinCap(e, "customers", 99)).toBe(true);
    expect(withinCap(e, "customers", 100)).toBe(false);
    expect(e.caps.cards).toBe(1);
    expect(hasFeature(e, "dataExport")).toBe(false);
  });

  it("unlocks Pro and Elite features on the right plans", () => {
    expect(hasFeature(entitlements({ plan: "PRO", status: "ACTIVE", now }), "hidePoweredBy")).toBe(true);
    expect(hasFeature(entitlements({ plan: "GROWTH", status: "ACTIVE", now }), "proximityMessages")).toBe(true);
    expect(hasFeature(entitlements({ plan: "ELITE", status: "ACTIVE", now }), "apiAccess")).toBe(true);
    expect(hasFeature(entitlements({ plan: "PRO", status: "ACTIVE", now }), "apiAccess")).toBe(false);
  });

  it("keeps a 7-day past_due grace, then goes read-only", () => {
    const early = entitlements({ plan: "PRO", status: "PAST_DUE", pastDueSince: new Date(now.getTime() - 2 * day), graceDays: 7, now });
    expect(early.canReward).toBe(true);
    expect(early.pastDueGraceDaysLeft).toBe(5);
    const late = entitlements({ plan: "PRO", status: "PAST_DUE", pastDueSince: new Date(now.getTime() - 8 * day), graceDays: 7, now });
    expect(late.canReward).toBe(false);
    expect(late.readOnly).toBe(true);
  });

  it("a comped account stays fully open on Pro with no trial, billing or expiry state", () => {
    const e = entitlements({ plan: "PRO", status: "EXPIRED", trialEndsAt: new Date(now.getTime() - 30 * day), comped: true, now });
    expect(e.comped).toBe(true);
    expect(e.status).toBe("EXPIRED");
    expect(e.readOnly).toBe(false);
    expect(e.canReward).toBe(true); // comp overrides even a stale EXPIRED status
  });
  it("a comped ACTIVE account never shows trial, past-due or reactivate prompts", () => {
    const e = entitlements({ plan: "PRO", status: "ACTIVE", comped: true, now });
    expect(e.comped).toBe(true);
    expect(e.canReward).toBe(true);
    expect(e.showTrialBanner).toBe(false);
    expect(e.showReactivatePrompt).toBe(false);
    expect(e.isTrial).toBe(false);
    expect(e.caps.cards).toBe(PLANS.PRO.caps.cards);
  });
  it("canceled/expired is read-only (cards still render, rewarding blocked)", () => {
    for (const status of ["CANCELED", "EXPIRED"] as const) {
      const e = entitlements({ plan: "ELITE", status, now });
      expect(e.readOnly).toBe(true);
      expect(e.canReward).toBe(false);
      expect(e.showReactivatePrompt).toBe(true);
    }
  });
});
