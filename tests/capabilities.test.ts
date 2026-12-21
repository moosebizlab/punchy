import { describe, it, expect } from "vitest";
import { entitlements } from "../src/lib/entitlements";
import { canExport, canSendPush, canUseProximity, hasCap } from "../src/lib/capabilities";

const ent = (plan: "STARTER" | "GROWTH" | "PRO") => entitlements({ plan, status: "ACTIVE", now: new Date("2026-01-01") });

describe("Phase 2 plan gates", () => {
  it("data export is Pro+ only", () => {
    expect(canExport(ent("STARTER"))).toBe(false);
    expect(canExport(ent("GROWTH"))).toBe(false);
    expect(canExport(ent("PRO"))).toBe(true);
  });
  it("trial gets Pro-level export and unlimited push", () => {
    const t = entitlements({ plan: "STARTER", status: "TRIALING", now: new Date("2026-01-01") });
    expect(canExport(t)).toBe(true);
    expect(canSendPush(t, 999)).toBe(true);
  });
  it("push cap: Starter 0, Growth 1/month, Pro unlimited", () => {
    expect(canSendPush(ent("STARTER"), 0)).toBe(false);
    expect(canSendPush(ent("GROWTH"), 0)).toBe(true);
    expect(canSendPush(ent("GROWTH"), 1)).toBe(false);
    expect(canSendPush(ent("PRO"), 1000)).toBe(true);
  });
  it("proximity messages are Growth+", () => {
    expect(canUseProximity(ent("STARTER"))).toBe(false);
    expect(canUseProximity(ent("GROWTH"))).toBe(true);
    expect(hasCap(ent("PRO"), "proximityMessages")).toBe(true);
  });
  it("read-only businesses cannot send", () => {
    const e = entitlements({ plan: "PRO", status: "EXPIRED", now: new Date("2026-01-01") });
    expect(canSendPush(e, 0)).toBe(false);
  });
});
