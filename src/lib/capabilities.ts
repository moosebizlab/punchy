import type { Entitlements } from "./entitlements";
import type { CapKey } from "./plans";

/** Central server-side plan gate. UI never decides what a business may do. */
export function hasCap(ent: Entitlements, cap: CapKey): boolean {
  const value = ent.caps[cap];
  return typeof value === "boolean" ? value : typeof value === "number" ? value > 0 : false;
}

export function canExport(ent: Entitlements): boolean { return hasCap(ent, "dataExport"); }
export function canUseProximity(ent: Entitlements): boolean { return hasCap(ent, "proximityMessages"); }
/** Automated campaigns are Elite-tier, but comped accounts get them too. */
export function canAutomate(ent: Entitlements): boolean { return ent.comped || hasCap(ent, "automatedMessages"); }

/** pushMessagesPerMonth is a numeric cap: 0 (Starter), 1 (Growth), Infinity (Pro/trial). */
export function canSendPush(ent: Entitlements, sentThisMonth: number): boolean {
  if (ent.readOnly) return false;
  const cap = ent.caps.pushMessagesPerMonth;
  if (typeof cap === "boolean") return cap;
  return sentThisMonth < cap;
}
