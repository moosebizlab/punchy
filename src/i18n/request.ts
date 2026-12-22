import { getRequestConfig } from "next-intl/server";
import { headers } from "next/headers";
import { defaultLocale, getMessages, isLocale, type Locale } from "./config";

export default getRequestConfig(async () => {
  // Middleware sets this header for every internally rewritten page request.
  const h = await headers();
  const raw = h.get("x-punchy-locale");
  const locale: Locale = isLocale(raw) ? raw : defaultLocale;
  return { locale, messages: await getMessages(locale) };
});
