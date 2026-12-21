/** Pure reward state machine. All DB writes go through rewards-db.ts. */
export type CardType = "STAMP" | "POINTS" | "MEMBERSHIP";
export type ActionType = "STAMP" | "POINTS" | "REDEEM" | "VOID";

export interface CardRules {
  type: CardType;
  stampsRequired?: number;
  stampIcon?: string;
  welcomeStamps?: number;
  cooldownMinutes?: number;
  pointsPerVisit?: number;
  pointsPerDollar?: number;
  rewardTiers?: { points: number; name: string }[];
  tier?: string;
  expiryDate?: string;
}

export interface RewardState {
  stamps: number;
  points: number;
  redemptions: number;
  lastScanAt: number | null; // epoch ms
  lastTransactionId: string | null;
}

export const emptyState = (): RewardState => ({
  stamps: 0, points: 0, redemptions: 0, lastScanAt: null, lastTransactionId: null,
});

export interface TxLike {
  type: ActionType;
  amount: number;
  balanceAfter: number;
  voidedBy?: string | null;
  createdAt: Date | string;
  id: string;
  metadata?: unknown;
}

export function computeState(transactions: TxLike[]): RewardState {
  let stamps = 0, points = 0, redemptions = 0;
  let lastScanAt: number | null = null;
  let lastTransactionId: string | null = null;
  for (const tx of transactions) {
    if (tx.voidedBy) continue;
    const t = tx.createdAt instanceof Date ? tx.createdAt.getTime() : new Date(tx.createdAt).getTime();
    // A welcome stamp starts the card but is not a staff scan, so it must not start the cooldown.
    const welcome = typeof tx.metadata === "object" && tx.metadata !== null &&
      (tx.metadata as Record<string, unknown>).welcome === true;
    if (!welcome && (lastScanAt === null || t > lastScanAt)) { lastScanAt = t; lastTransactionId = tx.id; }
    switch (tx.type) {
      case "STAMP": stamps += tx.amount; break;
      case "POINTS": points += tx.amount; break;
      case "REDEEM":
        redemptions += 1;
        // redemption consumes the qualifying balance (stamp card resets, points spends a tier)
        stamps = 0;
        points = 0;
        break;
      case "VOID": break; // voided transactions are skipped above via voidedBy
    }
  }
  return { stamps, points, redemptions, lastScanAt, lastTransactionId };
}

export const DEFAULT_COOLDOWN_SECONDS = 20;

export function canScan(state: RewardState, now: number, cooldownSeconds = DEFAULT_COOLDOWN_SECONDS): boolean {
  return state.lastScanAt === null || now - state.lastScanAt >= cooldownSeconds * 1000;
}

export function cooldownRemaining(state: RewardState, now: number, cooldownSeconds = DEFAULT_COOLDOWN_SECONDS): number {
  if (state.lastScanAt === null) return 0;
  return Math.max(0, cooldownSeconds * 1000 - (now - state.lastScanAt));
}

export interface ApplyResult {
  ok: boolean;
  state: RewardState;
  transaction?: { type: ActionType; amount: number; balanceAfter: number };
  error?: "COOLDOWN" | "NOTHING_TO_REDEEM" | "INVALID_ACTION" | "INVALID_AMOUNT" | "MEMBERSHIP_STATIC";
}

/** Validate + compute the next balance. No side effects; safe to unit test exhaustively. */
export function applyAction(params: {
  rules: CardRules;
  state: RewardState;
  action: ActionType;
  amount?: number;
  now: number;
  cooldownSeconds?: number;
}): ApplyResult {
  const { rules, state, action, now } = params;
  const amount = params.amount ?? 1;
  const cooldown = params.cooldownSeconds ?? DEFAULT_COOLDOWN_SECONDS;
  const next: RewardState = { ...state };

  if (action === "VOID") {
    // VOID is handled at the DB layer (marks the last transaction voidedBy).
    return { ok: true, state: next };
  }
  if (rules.type === "MEMBERSHIP") return { ok: false, state: next, error: "MEMBERSHIP_STATIC" };
  if (!Number.isInteger(amount) || amount < 1 || amount > 100) return { ok: false, state: next, error: "INVALID_AMOUNT" };
  if (action === "STAMP" && rules.type !== "STAMP") return { ok: false, state: next, error: "INVALID_ACTION" };
  if (action === "POINTS" && rules.type !== "POINTS") return { ok: false, state: next, error: "INVALID_ACTION" };
  if (!canScan(state, now, cooldown)) return { ok: false, state: next, error: "COOLDOWN" };

  let balanceAfter = 0;
  if (action === "STAMP") {
    const required = rules.stampsRequired ?? 10;
    next.stamps = Math.min(required, state.stamps + amount);
    balanceAfter = next.stamps;
  } else if (action === "POINTS") {
    const perVisit = rules.pointsPerVisit ?? 1;
    const earned = amount * perVisit;
    next.points = state.points + earned;
    balanceAfter = next.points;
  } else if (action === "REDEEM") {
    if (rules.type === "STAMP") {
      const required = rules.stampsRequired ?? 10;
      if (state.stamps < required) return { ok: false, state: next, error: "NOTHING_TO_REDEEM" };
      next.stamps = 0; // resets after redemption
      next.redemptions += 1;
      balanceAfter = 0;
    } else {
      const tiers = rules.rewardTiers ?? [];
      const affordable = tiers.filter((t) => t.points <= state.points).sort((a, b) => b.points - a.points)[0];
      if (!affordable) return { ok: false, state: next, error: "NOTHING_TO_REDEEM" };
      next.points = state.points - affordable.points;
      next.redemptions += 1;
      balanceAfter = next.points;
    }
  } else {
    return { ok: false, state: next, error: "INVALID_ACTION" };
  }

  next.lastScanAt = now;
  return { ok: true, state: next, transaction: { type: action, amount, balanceAfter } };
}

export function rewardReady(rules: CardRules, state: RewardState): boolean {
  if (rules.type === "STAMP") return state.stamps >= (rules.stampsRequired ?? 10);
  if (rules.type === "POINTS") return (rules.rewardTiers ?? []).some((t) => t.points <= state.points);
  return false;
}
