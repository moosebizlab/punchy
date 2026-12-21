import { PLANS, type CapKey, type PlanSlug } from "./plans";

export type SubscriptionStatus = "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED";

export interface EntitlementInput {
  plan: PlanSlug;
  status: SubscriptionStatus;
  trialEndsAt?: Date | string | null;
  pastDueSince?: Date | string | null;
  currentPeriodEnd?: Date | string | null;
  graceDays?: number;
  comped?: boolean;
  now?: Date;
}

export interface Entitlements {
  plan: PlanSlug;
  effectivePlan: PlanSlug;
  status: SubscriptionStatus;
  caps: Record<CapKey, number | boolean>;
  readOnly: boolean;
  canReward: boolean;
  isTrial: boolean;
  trialDaysLeft: number;
  showTrialBanner: boolean;
  showReactivatePrompt: boolean;
  pastDueGraceDaysLeft: number;
  comped: boolean;
}

function toDate(value?: Date | string | null): Date | null {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * CENTRAL plan-limit authority. Called by every server-side mutation, never by UI alone.
 * Trial = full Pro-level access. Expired/canceled = read-only (existing wallet
 * cards still render; rewarding is blocked; no data is ever deleted).
 */
export function entitlements(input: EntitlementInput): Entitlements {
  const now = input.now ?? new Date();
  const graceDays = input.graceDays ?? 7;
  const trialEndsAt = toDate(input.trialEndsAt);
  const pastDueSince = toDate(input.pastDueSince);
  // A comped account is active on its plan forever, never trialing, never billed.
  const comped = input.comped === true;
  const inTrial = !comped && input.status === "TRIALING";
  const effectivePlan: PlanSlug = inTrial ? "PRO" : input.plan;

  // A trial that has run out but whose webhook hasn't landed yet is expired.
  const trialExpired = inTrial && trialEndsAt !== null && trialEndsAt.getTime() <= now.getTime();
  const graceExpired =
    input.status === "PAST_DUE" && pastDueSince !== null &&
    pastDueSince.getTime() + graceDays * 86_400_000 <= now.getTime();

  const terminal = !comped && (input.status === "CANCELED" || input.status === "EXPIRED" || trialExpired || graceExpired);
  const readOnly = terminal;
  const canReward = !readOnly;

  const trialDaysLeft = trialEndsAt
    ? Math.max(0, Math.ceil((trialEndsAt.getTime() - now.getTime()) / 86_400_000))
    : 0;
  const pastDueGraceDaysLeft = pastDueSince
    ? Math.max(0, graceDays - Math.floor((now.getTime() - pastDueSince.getTime()) / 86_400_000))
    : graceDays;

  return {
    plan: input.plan,
    effectivePlan,
    status: input.status,
    caps: { ...PLANS[effectivePlan].caps },
    readOnly,
    canReward,
    isTrial: inTrial && !trialExpired,
    trialDaysLeft,
    showTrialBanner: inTrial && !trialExpired && !comped,
    showReactivatePrompt: terminal,
    pastDueGraceDaysLeft,
    comped,
  };
}

export function capAsNumber(value: number | boolean): number {
  return typeof value === "boolean" ? (value ? Infinity : 0) : value;
}

export function withinCap(ent: Entitlements, cap: CapKey, current: number): boolean {
  return current < capAsNumber(ent.caps[cap]);
}

export function hasFeature(ent: Entitlements, cap: CapKey): boolean {
  const value = ent.caps[cap];
  return typeof value === "boolean" ? value : value > 0;
}
