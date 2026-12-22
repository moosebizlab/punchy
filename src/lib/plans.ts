export type PlanSlug = "STARTER" | "GROWTH" | "PRO" | "ELITE";
export type CapKey =
  | "cards" | "customers" | "staffPasswords" | "analytics" | "collectionFields"
  | "customerManagement" | "pushMessagesPerMonth" | "dataExport" | "hidePoweredBy"
  | "remoteRewards" | "proximityMessages" | "automatedMessages" | "sms" | "apiAccess";

export interface PlanDef {
  slug: PlanSlug;
  monthlyMxn: number;
  annualMxn: number; // 2 months free = 10x monthly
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
    slug: "STARTER", monthlyMxn: 199, annualMxn: 1990,
    monthlyPriceEnv: "STRIPE_PRICE_STARTER_MONTHLY", annualPriceEnv: "STRIPE_PRICE_STARTER_ANNUAL",
    caps: { ...baseCaps },
  },
  GROWTH: {
    slug: "GROWTH", monthlyMxn: 399, annualMxn: 3990,
    monthlyPriceEnv: "STRIPE_PRICE_GROWTH_MONTHLY", annualPriceEnv: "STRIPE_PRICE_GROWTH_ANNUAL",
    caps: { ...baseCaps, cards: 2, customers: Infinity, proximityMessages: true, pushMessagesPerMonth: 1 },
  },
  PRO: {
    slug: "PRO", monthlyMxn: 699, annualMxn: 6990,
    monthlyPriceEnv: "STRIPE_PRICE_PRO_MONTHLY", annualPriceEnv: "STRIPE_PRICE_PRO_ANNUAL",
    caps: {
      ...baseCaps, cards: 3, customers: Infinity, collectionFields: true,
      customerManagement: true, pushMessagesPerMonth: Infinity, dataExport: true,
      hidePoweredBy: true, remoteRewards: true, proximityMessages: true,
    },
  },
  ELITE: {
    slug: "ELITE", monthlyMxn: 1299, annualMxn: 12990,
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

export function formatMXN(pesos: number, locale = "es-MX"): string {
  return new Intl.NumberFormat(locale, { style: "currency", currency: "MXN" }).format(pesos);
}
