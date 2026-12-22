import type { Locale } from "@/i18n/config";
import type { LocalizedBodies } from "./messages";

export type AutomationType = "BIRTHDAY" | "WIN_BACK" | "NEAR_REWARD";

export interface Candidate {
  id: string;
  email: string;
  name: string;
  preferredLocale: Locale;
  marketingConsent: boolean;
  birthday?: Date | null;
  lastScanAt?: Date | null;
  stamps?: number;
  stampsRequired?: number;
  deliveredRecently?: boolean;
}

/** Pure eligibility rules, so cron behaviour is testable without a database. */
export function isEligible(type: AutomationType, c: Candidate, now: Date, delayDays = 30): boolean {
  if (!c.marketingConsent || c.deliveredRecently) return false;
  if (type === "BIRTHDAY") {
    if (!c.birthday) return false;
    return c.birthday.getUTCMonth() === now.getUTCMonth() && c.birthday.getUTCDate() === now.getUTCDate();
  }
  if (type === "WIN_BACK") {
    if (!c.lastScanAt) return false;
    return now.getTime() - c.lastScanAt.getTime() >= delayDays * 86_400_000;
  }
  if (type === "NEAR_REWARD") {
    const required = c.stampsRequired ?? 10;
    return (c.stamps ?? 0) === required - 1;
  }
  return false;
}

export function automationBodies(type: AutomationType, bodies: LocalizedBodies): LocalizedBodies {
  return bodies;
}
