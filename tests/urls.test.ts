import { describe, it, expect } from "vitest";
import { absoluteUrl, localeUrl, joinUrl, passkitWebServiceURL, stripeWebhookUrl, stripeReturnUrls, googleWalletOrigins, posterUrl, webCardUrl } from "../src/lib/urls";

const base = "https://punchy.kormexai.com";

describe("single PUBLIC_BASE_URL authority", () => {
  it("never leaks the /punchy internal prefix into a public URL", () => {
    for (const url of [absoluteUrl("/", base), joinUrl("coffee-club", "es", base), stripeWebhookUrl(base), passkitWebServiceURL(base), posterUrl("coffee-club", "es", base)]) {
      expect(url.startsWith(base)).toBe(true);
      expect(new URL(url).pathname.startsWith("/punchy")).toBe(false);
    }
  });

  it("bakes the canonical PassKit webServiceURL and webhook URL", () => {
    expect(passkitWebServiceURL(base)).toBe(`${base}/api/passkit/v1`);
    expect(stripeWebhookUrl(base)).toBe(`${base}/api/stripe/webhook`);
  });

  it("never prefixes the default (Spanish) locale", () => {
    expect(localeUrl("es", "/pricing", base)).toBe(`${base}/pricing`);
    expect(localeUrl("es", "/", base)).toBe(`${base}/`);
    expect(joinUrl("coffee-club", "es", base)).toBe(`${base}/join/coffee-club`);
  });

  it("derives Stripe return URLs, origins and the web card URL from the same base", () => {
    const urls = stripeReturnUrls("es", base);
    expect(urls.success_url).toContain(`${base}/dashboard/settings`);
    expect(urls.cancel_url).toBe(`${base}/dashboard/settings?billing=cancel`);
    expect(urls.return_url).toBe(`${base}/dashboard/settings`);
    expect(googleWalletOrigins(base)).toEqual(["punchy.kormexai.com"]);
    expect(webCardUrl("PNC-ABC", "es", "key123", base)).toBe(`${base}/card/PNC-ABC?k=key123`);
  });
});
