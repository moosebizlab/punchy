export type PlanSlug = "STARTER" | "GROWTH" | "PRO" | "ELITE";
export type CapKey =
  | "cards" | "customers" | "staffPasswords" | "analytics" | "collectionFields"
  | "customerManagement" | "pushMessagesPerMonth" | "dataExport" | "hidePoweredBy"
  | "remoteRewards" | "proximityMessages" | "automatedMessages" | "sms" | "apiAccess";

export interface PlanDef {
  slug: PlanSlug;
  monthlyCad: number;
  annualCad: number; // 2 months free = 10x monthly
  monthlyPriceEnv: string;
  annualPriceEnv: string;
  caps: Record<CapKey, number | boolean>;
}

const baseCaps: Record<CapKey, number | boolean> = {
  cards: 1, customers: 100, staffPasswords: true, analytics: true,
  collectionFields: false, customerManagement: false, pushMessagesPerMonth: 0,
  dataExport: false, hidePoweredBy: false, remoteRewards: false,
  proximityMessages: false, automatedMessages: false, sms: false, apiAccess: false,
};

export const PLANS: Record<PlanSlug, PlanDef> = {
  STARTER: {
    slug: "STARTER", monthlyCad: 12, annualCad: 120,
    monthlyPriceEnv: "STRIPE_PRICE_STARTER_MONTHLY", annualPriceEnv: "STRIPE_PRICE_STARTER_ANNUAL",
    caps: { ...baseCaps },
  },
  GROWTH: {
    slug: "GROWTH", monthlyCad: 24, annualCad: 240,
    monthlyPriceEnv: "STRIPE_PRICE_GROWTH_MONTHLY", annualPriceEnv: "STRIPE_PRICE_GROWTH_ANNUAL",
    caps: { ...baseCaps, cards: 2, customers: Infinity, proximityMessages: true, pushMessagesPerMonth: 1 },
  },
  PRO: {
    slug: "PRO", monthlyCad: 42, annualCad: 420,
    monthlyPriceEnv: "STRIPE_PRICE_PRO_MONTHLY", annualPriceEnv: "STRIPE_PRICE_PRO_ANNUAL",
    caps: {
      ...baseCaps, cards: 3, customers: Infinity, collectionFields: true,
      customerManagement: true, pushMessagesPerMonth: Infinity, dataExport: true,
      hidePoweredBy: true, remoteRewards: true, proximityMessages: true,
    },
  },
  ELITE: {
    slug: "ELITE", monthlyCad: 89, annualCad: 890,
    monthlyPriceEnv: "STRIPE_PRICE_ELITE_MONTHLY", annualPriceEnv: "STRIPE_PRICE_ELITE_ANNUAL",
    caps: {
      ...baseCaps, cards: 10, customers: Infinity, collectionFields: true,
      customerManagement: true, pushMessagesPerMonth: Infinity, dataExport: true,
      hidePoweredBy: true, remoteRewards: true, proximityMessages: true,
      automatedMessages: true, sms: true, apiAccess: true,
    },
  },
};

export const PLAN_ORDER: PlanSlug[] = ["STARTER", "GROWTH", "PRO", "ELITE"];

export function priceIdFor(plan: PlanSlug, interval: "monthly" | "annual"): string {
  const key = PLANS[plan][interval === "monthly" ? "monthlyPriceEnv" : "annualPriceEnv"];
  const value = process.env[key];
  return value ?? "";
}

export function formatCAD(cents: number, locale = "en-CA"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "CAD" }).format(cents / 100);
}
