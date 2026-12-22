import { NextResponse } from "next/server";
import type Stripe from "stripe";
import { stripe, handleStripeEvent } from "@/lib/stripe";
import { logger } from "@/lib/logger";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/** https://punchy.kormexai.com/api/stripe/webhook — signature verification + idempotency. */
export async function POST(request: Request) {
  const signature = request.headers.get("stripe-signature");
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!signature || !secret) return NextResponse.json({ error: "not_configured" }, { status: 400 });
  const raw = await request.text();
  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(raw, signature, secret);
  } catch (error) {
    logger.warn("stripe.webhook_bad_signature", { error: String(error) });
    return NextResponse.json({ error: "invalid_signature" }, { status: 400 });
  }
  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, ...result });
  } catch (error) {
    logger.error("stripe.webhook_failed", { id: event.id, error: String(error) });
    return NextResponse.json({ error: "handler_failed" }, { status: 500 });
  }
}
