/**
 * SINGLE SOURCE OF TRUTH for absolute URLs.
 * Nothing in this app may build an absolute URL from a request host.
 * Apple passes bake webServiceURL in on first issue, so this must be correct from day one.
 */
export const PUBLIC_BASE_URL = (process.env.PUBLIC_BASE_URL ?? "https://punchy.kormexai.com").replace(/\/$/, "");

export function absoluteUrl(path: string, base: string = PUBLIC_BASE_URL): string {
  const clean = path.startsWith("/") ? path : `/${path}`;
  return `${base}${clean}`;
}

export function localeUrl(locale: string, path: string, base: string = PUBLIC_BASE_URL): string {
  const prefix = locale === "es" ? "" : `/${locale}`;
  return absoluteUrl(`${prefix}${path.startsWith("/") ? path : `/${path}`}`, base);
}

export function joinUrl(slug: string, locale: string, base: string = PUBLIC_BASE_URL): string {
  return localeUrl(locale, `/join/${encodeURIComponent(slug)}`, base);
}

export function passkitWebServiceURL(base: string = PUBLIC_BASE_URL): string {
  return absoluteUrl("/api/passkit/v1", base);
}

export function stripeWebhookUrl(base: string = PUBLIC_BASE_URL): string {
  return absoluteUrl("/api/stripe/webhook", base);
}

export function googleWalletOrigins(base: string = PUBLIC_BASE_URL): string[] {
  return [base.replace(/^https?:\/\//, "")];
}

export function stripeReturnUrls(locale: string, base: string = PUBLIC_BASE_URL) {
  return {
    success_url: `${localeUrl(locale, "/dashboard/settings?billing=success", base)}&session_id={CHECKOUT_SESSION_ID}`,
    cancel_url: localeUrl(locale, "/dashboard/settings?billing=cancel", base),
    return_url: localeUrl(locale, "/dashboard/settings", base),
  };
}

export function webCardUrl(serialNumber: string, locale: string, key?: string, base: string = PUBLIC_BASE_URL): string {
  const suffix = key ? `?k=${encodeURIComponent(key)}` : "";
  return localeUrl(locale, `/card/${encodeURIComponent(serialNumber)}${suffix}`, base);
}

export function posterUrl(slug: string, locale: string, base: string = PUBLIC_BASE_URL): string {
  return absoluteUrl(`/api/poster/${encodeURIComponent(slug)}?lang=${encodeURIComponent(locale)}`, base);
}

export function qrPayloadForJoin(slug: string, locale: string, base: string = PUBLIC_BASE_URL): string {
  return joinUrl(slug, locale, base);
}
