import { describe, it, expect } from "vitest";
import { isEligible } from "../src/lib/automation";
import { shortCodeFor } from "../src/lib/short-code";
import { canAutomate } from "../src/lib/capabilities";
import { entitlements } from "../src/lib/entitlements";

const now = new Date("2026-12-21T12:00:00Z");
const base = { id: "c1", email: "a@b.co", name: "A", preferredLocale: "en" as const, marketingConsent: true };

describe("automation eligibility", () => {
  it("birthday fires on month/day match in UTC", () => {
    expect(isEligible("BIRTHDAY", { ...base, birthday: new Date("1990-12-21T00:00:00Z") }, now)).toBe(true);
    expect(isEligible("BIRTHDAY", { ...base, birthday: new Date("1990-12-22T00:00:00Z") }, now)).toBe(false);
    expect(isEligible("BIRTHDAY", base, now)).toBe(false);
  });
  it("win-back needs delayDays since last scan", () => {
    expect(isEligible("WIN_BACK", { ...base, lastScanAt: new Date("2026-11-01T00:00:00Z") }, now, 30)).toBe(true);
    expect(isEligible("WIN_BACK", { ...base, lastScanAt: new Date("2026-12-10T00:00:00Z") }, now, 30)).toBe(false);
    expect(isEligible("WIN_BACK", base, now, 30)).toBe(false);
  });
  it("near-reward is exactly one stamp away", () => {
    expect(isEligible("NEAR_REWARD", { ...base, stamps: 4, stampsRequired: 5 }, now)).toBe(true);
    expect(isEligible("NEAR_REWARD", { ...base, stamps: 3, stampsRequired: 5 }, now)).toBe(false);
  });
  it("CASL: no consent or already-delivered means no message", () => {
    expect(isEligible("BIRTHDAY", { ...base, marketingConsent: false, birthday: new Date("1990-12-21T00:00:00Z") }, now)).toBe(false);
    expect(isEligible("NEAR_REWARD", { ...base, stamps: 4, stampsRequired: 5, deliveredRecently: true }, now)).toBe(false);
  });
});

describe("short code", () => {
  it("is stable, 6 digits and distinct across serials", () => {
    const a = shortCodeFor("PNC-ABC"); const b = shortCodeFor("PNC-ABC"); const c = shortCodeFor("PNC-XYZ");
    expect(a).toBe(b); expect(a).toMatch(/^\d{6}$/); expect(a).not.toBe(c);
  });
});

describe("automation entitlement", () => {
  it("is gated except for comped/Elite", () => {
    expect(canAutomate(entitlements({ plan: "PRO", status: "ACTIVE", now }))).toBe(false);
    expect(canAutomate(entitlements({ plan: "PRO", status: "ACTIVE", comped: true, now }))).toBe(true);
    expect(canAutomate(entitlements({ plan: "ELITE", status: "ACTIVE", now }))).toBe(true);
  });
});
