import { describe, it, expect } from "vitest";
import Stripe from "stripe";

const secret = "whsec_punchy_test_secret";
const stripe = new Stripe("sk_test_dummy");

function signedEvent(id: string) {
  const payload = JSON.stringify({ id, object: "event", type: "invoice.paid", data: { object: { id: "in_1" } } });
  const timestamp = Math.floor(Date.now() / 1000);
  const signature = stripe.webhooks.generateTestHeaderString({ payload, secret, timestamp });
  return { payload, signature };
}

describe("Stripe webhook signature verification", () => {
  it("accepts a correctly signed event", () => {
    const { payload, signature } = signedEvent("evt_1");
    const event = stripe.webhooks.constructEvent(payload, signature, secret);
    expect(event.id).toBe("evt_1");
    expect(event.type).toBe("invoice.paid");
  });
  it("rejects a tampered payload and a wrong secret", () => {
    const { payload, signature } = signedEvent("evt_2");
    expect(() => stripe.webhooks.constructEvent(payload + " ", signature, secret)).toThrow();
    expect(() => stripe.webhooks.constructEvent(payload, signature, "whsec_wrong")).toThrow();
  });
});
