/**
 * Stripe product/price/coupon/promo seed. TEST MODE FIRST.
 *   npm run stripe:seed
 * Prints the env lines to paste into .env.local / the Linode .env.
 * Idempotent: reuses products by metadata key, never creates duplicate prices.
 */
import Stripe from "stripe";
import { PLANS, PLAN_ORDER } from "../src/lib/plans";

if (!process.env.STRIPE_SECRET_KEY) {
  console.error("STRIPE_SECRET_KEY is required (use sk_test_... first)");
  process.exit(1);
}
if (process.env.STRIPE_SECRET_KEY.startsWith("sk_live_")) {
  console.error("Refusing to seed with a LIVE key by default. Set STRIPE_ALLOW_LIVE_SEED=1 explicitly.");
  if (process.env.STRIPE_ALLOW_LIVE_SEED !== "1") process.exit(1);
}

const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
const lines: string[] = [];

async function upsertProduct(slug: string, name: string): Promise<string> {
  const existing = await stripe.products.search({ query: `metadata['punchy_plan_mx']:'${slug}'` });
  if (existing.data.length) return existing.data[0].id;
  const product = await stripe.products.create({ name, metadata: { punchy_plan_mx: slug } });
  return product.id;
}

async function findOrCreatePrice(productId: string, cents: number, interval: "month" | "year", slug: string) {
  const prices = await stripe.prices.list({ product: productId, active: true, limit: 100 });
  const found = prices.data.find(
    (p) => p.unit_amount === cents && p.recurring?.interval === interval && p.metadata?.punchy_interval_mx === interval,
  );
  if (found) return found.id;
  const price = await stripe.prices.create({
    product: productId,
    unit_amount: cents,
    currency: "mxn",
    recurring: { interval },
    metadata: { punchy_interval_mx: interval, punchy_plan_mx: slug },
  });
  return price.id;
}

async function seed() {
  for (const slug of PLAN_ORDER.filter((p) => p !== "ELITE")) {
    const plan = PLANS[slug];
    const productId = await upsertProduct(slug, `Punchy ${slug[0] + slug.slice(1).toLowerCase()}`);
    const monthly = await findOrCreatePrice(productId, plan.monthlyMxn * 100, "month", slug);
    const annual = await findOrCreatePrice(productId, plan.annualMxn * 100, "year", slug);
    lines.push(`${plan.monthlyPriceEnv}=${monthly}`);
    lines.push(`${plan.annualPriceEnv}=${annual}`);
    console.log(`${slug}: product=${productId} monthly=${monthly} annual=${annual}`);
  }

  // Welcome promo: 10% off the first 3 months.
  const coupons = await stripe.coupons.list({ limit: 100 });
  let coupon = coupons.data.find((c) => c.metadata?.punchy_welcome_mx === "1");
  if (!coupon) {
    coupon = await stripe.coupons.create({
      percent_off: 10,
      duration: "repeating",
      duration_in_months: 3,
      currency: "mxn",
      name: "Punchy MX bienvenida: 10% de descuento 3 meses",
      metadata: { punchy_welcome_mx: "1" },
    });
  }
  const promos = await stripe.promotionCodes.list({ limit: 100, coupon: coupon.id });
  let promo = promos.data.find((p) => p.code === "BIENVENIDO10");
  if (!promo) promo = await stripe.promotionCodes.create({ promotion: { type: "coupon", coupon: coupon.id }, code: "BIENVENIDO10" });
  lines.push(`STRIPE_WELCOME_PROMO_CODE_ID=${promo.id}`);
  console.log(`coupon=${coupon.id} promo=${promo.id} code=BIENVENIDO10`);

  console.log("\n──── Paste into .env.local / /opt/chicle/punchy/.env ────");
  console.log(lines.join("\n"));
  console.log(`\nWebhook endpoint: ${process.env.PUBLIC_BASE_URL ?? "https://punchy.kormexai.com"}/api/stripe/webhook`);
  console.log("Events: checkout.session.completed, customer.subscription.created/updated/deleted/trial_will_end, invoice.paid, invoice.payment_failed");
}

seed().catch((error) => {
  console.error("stripe:seed failed:", error);
  process.exit(1);
});
