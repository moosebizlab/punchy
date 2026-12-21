import { describe, it, expect } from "vitest";
import { absoluteUrl, localeUrl, joinUrl, passkitWebServiceURL, stripeWebhookUrl, stripeReturnUrls, googleWalletOrigins, posterUrl, webCardUrl } from "../src/lib/urls";

const base = "https://punchy.chicle.ca";

describe("single PUBLIC_BASE_URL authority", () => {
  it("never leaks the /punchy internal prefix into a public URL", () => {
    for (const url of [absoluteUrl("/", base), joinUrl("coffee-club", "fr", base), stripeWebhookUrl(base), passkitWebServiceURL(base), posterUrl("coffee-club", "es", base)]) {
      expect(url.startsWith(base)).toBe(true);
      expect(new URL(url).pathname.startsWith("/punchy")).toBe(false);
    }
  });

  it("bakes the canonical PassKit webServiceURL and webhook URL", () => {
    expect(passkitWebServiceURL(base)).toBe(`${base}/api/passkit/v1`);
    expect(stripeWebhookUrl(base)).toBe(`${base}/api/stripe/webhook`);
  });

  it("prefixes fr/es but never en", () => {
    expect(localeUrl("en", "/pricing", base)).toBe(`${base}/pricing`);
    expect(localeUrl("fr", "/pricing", base)).toBe(`${base}/fr/pricing`);
    expect(joinUrl("coffee-club", "es", base)).toBe(`${base}/es/join/coffee-club`);
  });

  it("derives Stripe return URLs, origins and the web card URL from the same base", () => {
    const urls = stripeReturnUrls("fr", base);
    expect(urls.success_url).toContain(`${base}/fr/dashboard/settings`);
    expect(urls.cancel_url).toBe(`${base}/fr/dashboard/settings?billing=cancel`);
    expect(urls.return_url).toBe(`${base}/fr/dashboard/settings`);
    expect(googleWalletOrigins(base)).toEqual(["punchy.chicle.ca"]);
    expect(webCardUrl("PNC-ABC", "en", "key123", base)).toBe(`${base}/card/PNC-ABC?k=key123`);
  });
});
