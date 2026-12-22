import "server-only";
import Stripe from "stripe";
import { prisma } from "./db";
import { entitlements, type SubscriptionStatus } from "./entitlements";
import { priceIdFor, PLANS, type PlanSlug } from "./plans";
import { stripeReturnUrls, stripeWebhookUrl, PUBLIC_BASE_URL, absoluteUrl } from "./urls";
import { stripeLocale, type Locale } from "@/i18n/config";
import { sendEmail } from "./email";
import { audit } from "./audit";
import { logger } from "./logger";

export function stripe(): Stripe {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error("STRIPE_NOT_CONFIGURED");
  return new Stripe(process.env.STRIPE_SECRET_KEY);
}

/** Signup: Stripe Customer only (NO card). The 7-day trial is local + mirrored. */
export async function createTrialCustomer(params: { businessId: string; email: string; name: string; businessName: string }): Promise<string | null> {
  if (!process.env.STRIPE_SECRET_KEY) return null;
  const customer = await stripe().customers.create({
    email: params.email,
    name: params.businessName,
    metadata: { punchy_business_id: params.businessId, punchy_owner: params.name },
  });
  await prisma.business.update({ where: { id: params.businessId }, data: { stripeCustomerId: customer.id } });
  return customer.id;
}

/** Checkout for a plan. Trial end is NOT restarted: trial_end = signup trialEndsAt. */
export async function createCheckoutSession(params: {
  businessId: string; stripeCustomerId: string; plan: PlanSlug; interval: "monthly" | "annual";
  locale: Locale; trialEndsAt: Date | null; promoCodeId?: string;
}): Promise<string> {
  const price = priceIdFor(params.plan, params.interval);
  if (!price) throw new Error(`MISSING_PRICE_ID:${PLANS[params.plan][params.interval === "monthly" ? "monthlyPriceEnv" : "annualPriceEnv"]}`);
  const urls = stripeReturnUrls(params.locale);
  const trialInFuture = params.trialEndsAt && params.trialEndsAt.getTime() > Date.now();
  const session = await stripe().checkout.sessions.create({
    mode: "subscription",
    customer: params.stripeCustomerId,
    line_items: [{ price, quantity: 1 }],
    // No card required at signup; card is collected here to continue after trial.
    payment_method_collection: "if_required",
    subscription_data: {
      ...(trialInFuture ? { trial_end: Math.floor(params.trialEndsAt!.getTime() / 1000) } : {}),
      trial_settings: { end_behavior: { missing_payment_method: "cancel" } },
      metadata: { punchy_business_id: params.businessId, punchy_plan: params.plan },
    },
    automatic_tax: { enabled: (process.env.STRIPE_AUTOMATIC_TAX ?? "true") === "true" },
    allow_promotion_codes: true,
    ...(params.promoCodeId ? { discounts: [{ promotion_code: params.promoCodeId }] } : {}),
    locale: stripeLocale[params.locale],
    success_url: urls.success_url,
    cancel_url: urls.cancel_url,
    client_reference_id: params.businessId,
  });
  if (!session.url) throw new Error("STRIPE_NO_CHECKOUT_URL");
  return session.url;
}

export async function createPortalSession(stripeCustomerId: string, locale: Locale): Promise<string> {
  const session = await stripe().billingPortal.sessions.create({
    customer: stripeCustomerId,
    return_url: stripeReturnUrls(locale).return_url,
    ...(process.env.STRIPE_PORTAL_CONFIGURATION_ID ? { configuration: process.env.STRIPE_PORTAL_CONFIGURATION_ID } : {}),
  });
  return session.url;
}

function mapStatus(status: Stripe.Subscription.Status): SubscriptionStatus {
  switch (status) {
    case "trialing": return "TRIALING";
    case "active": return "ACTIVE";
    case "past_due": return "PAST_DUE";
    case "canceled": return "CANCELED";
    case "unpaid":
    case "incomplete_expired": return "EXPIRED";
    default: return "EXPIRED";
  }
}

function planFromPrice(priceId: string | undefined): PlanSlug | null {
  for (const plan of Object.keys(PLANS) as PlanSlug[]) {
    if (priceIdFor(plan, "monthly") === priceId || priceIdFor(plan, "annual") === priceId) return plan;
  }
  return null;
}

/** Mirrors a Stripe subscription into our Subscription row (single source of truth for entitlements). */
export async function syncSubscription(sub: Stripe.Subscription): Promise<void> {
  const business = await prisma.business.findFirst({
    where: { OR: [{ stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id }, { id: sub.metadata?.punchy_business_id ?? "" }] },
    include: { subscription: true, users: true },
  });
  if (!business) {
    logger.warn("stripe.subscription_unmatched", { subscriptionId: sub.id });
    return;
  }
  const plan = planFromPrice(sub.items.data[0]?.price.id) ?? sub.metadata?.punchy_plan as PlanSlug | undefined ?? business.subscription?.plan ?? "PRO";
  const status = mapStatus(sub.status);
  const trialEndsAt = sub.trial_end ? new Date(sub.trial_end * 1000) : business.subscription?.trialEndsAt ?? null;
  const currentPeriodEnd = sub.items.data[0]?.current_period_end ? new Date(sub.items.data[0].current_period_end * 1000) : null;
  await prisma.subscription.upsert({
    where: { businessId: business.id },
    create: {
      businessId: business.id, stripeSubscriptionId: sub.id,
      stripeCustomerId: typeof sub.customer === "string" ? sub.customer : sub.customer.id,
      plan, status, trialEndsAt, currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      pastDueSince: status === "PAST_DUE" ? new Date() : null,
    },
    update: {
      stripeSubscriptionId: sub.id, plan, status, trialEndsAt, currentPeriodEnd,
      cancelAtPeriodEnd: sub.cancel_at_period_end,
      ...(status === "PAST_DUE" && !business.subscription?.pastDueSince ? { pastDueSince: new Date() } : {}),
      ...(status === "ACTIVE" ? { pastDueSince: null } : {}),
    },
  });
  const terminal = status === "CANCELED" || status === "EXPIRED";
  await prisma.business.update({ where: { id: business.id }, data: { readOnly: terminal } });
  await audit({ businessId: business.id, actorType: "system", action: `stripe.subscription.${status}`, targetType: "Subscription", targetId: sub.id });
  logger.info("stripe.subscription_synced", { businessId: business.id, status, plan });
}

/** Idempotent webhook dispatch. processed event IDs are stored in the DB. */
export async function handleStripeEvent(event: Stripe.Event): Promise<{ handled: boolean; duplicate: boolean }> {
  const seen = await prisma.processedStripeEvent.findUnique({ where: { id: event.id } });
  if (seen) return { handled: false, duplicate: true };
  const business = await businessForEvent(event);
  switch (event.type) {
    case "checkout.session.completed": {
      const session = event.data.object as Stripe.Checkout.Session;
      if (session.subscription) {
        const sub = await stripe().subscriptions.retrieve(typeof session.subscription === "string" ? session.subscription : session.subscription.id);
        await syncSubscription(sub);
      }
      break;
    }
    case "customer.subscription.created":
    case "customer.subscription.updated":
    case "customer.subscription.deleted":
      await syncSubscription(event.data.object as Stripe.Subscription);
      break;
    case "customer.subscription.trial_will_end":
      await sendTrialWillEnd(event.data.object as Stripe.Subscription);
      break;
    case "invoice.paid":
      await onInvoicePaid(event.data.object as Stripe.Invoice);
      break;
    case "invoice.payment_failed":
      await onInvoiceFailed(event.data.object as Stripe.Invoice);
      break;
    default:
      logger.info("stripe.event_ignored", { type: event.type, id: event.id });
  }
  await prisma.processedStripeEvent.create({ data: { id: event.id, type: event.type, businessId: business?.id ?? null } });
  return { handled: true, duplicate: false };
}

async function businessForEvent(event: Stripe.Event): Promise<{ id: string; users: { email: string; name: string; locale: string }[] } | null> {
  const obj = event.data.object as unknown as Record<string, unknown>;
  const customerId = typeof obj.customer === "string" ? obj.customer
    : obj.customer && typeof obj.customer === "object" ? (obj.customer as { id?: string }).id
    : undefined;
  if (!customerId) return null;
  return prisma.business.findFirst({ where: { stripeCustomerId: customerId }, include: { users: true } });
}

async function sendTrialWillEnd(sub: Stripe.Subscription) {
  const business = await businessForEvent({ data: { object: { customer: sub.customer } } } as unknown as Stripe.Event);
  if (!business) return;
  const owner = business.users[0];
  if (!owner) return;
  const trialEnd = sub.trial_end ? new Date(sub.trial_end * 1000).toISOString().slice(0, 10) : "";
  await sendEmail({ to: owner.email, locale: owner.locale as Locale, template: "trialWillEnd", values: { name: owner.name, date: trialEnd } });
}

async function onInvoicePaid(invoice: Stripe.Invoice) {
  const business = await businessForEvent({ data: { object: invoice } } as unknown as Stripe.Event);
  const owner = business?.users[0];
  if (!owner) return;
  const amount = new Intl.NumberFormat("es-MX", { style: "currency", currency: "MXN" }).format((invoice.amount_paid ?? 0) / 100);
  await sendEmail({ to: owner.email, locale: owner.locale as Locale, template: "receipt", values: { name: owner.name, amount } });
}

async function onInvoiceFailed(invoice: Stripe.Invoice) {
  const business = await businessForEvent({ data: { object: invoice } } as unknown as Stripe.Event);
  const owner = business?.users[0];
  if (!owner || !business) return;
  const grace = Number(process.env.STRIPE_GRACE_DAYS ?? 7);
  await prisma.subscription.updateMany({ where: { businessId: business.id }, data: { status: "PAST_DUE", pastDueSince: new Date() } });
  await sendEmail({ to: owner.email, locale: owner.locale as Locale, template: "paymentFailed", values: { name: owner.name, days: grace } });
}

/** Daily cron (host crontab): expire trials/past-due grace Stripe did not report. */
export async function runSubscriptionCron(): Promise<{ expired: number }> {
  const now = new Date();
  const subs = await prisma.subscription.findMany({ where: { status: { in: ["TRIALING", "PAST_DUE"] } } });
  let expired = 0;
  for (const sub of subs) {
    const ent = entitlements({
      plan: sub.plan as PlanSlug, status: sub.status as SubscriptionStatus,
      trialEndsAt: sub.trialEndsAt, pastDueSince: sub.pastDueSince,
      graceDays: Number(process.env.STRIPE_GRACE_DAYS ?? 7), now,
    });
    if (ent.readOnly) {
      await prisma.subscription.update({ where: { id: sub.id }, data: { status: "EXPIRED" } });
      await prisma.business.update({ where: { id: sub.businessId }, data: { readOnly: true } });
      expired += 1;
    }
  }
  return { expired };
}

export const webhookUrl = stripeWebhookUrl();
export const checkoutBase = PUBLIC_BASE_URL;
export const portalReturn = absoluteUrl("/dashboard/settings");
