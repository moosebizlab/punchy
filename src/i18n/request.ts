import { getRequestConfig } from "next-intl/server";
import { headers } from "next/headers";
import { defaultLocale, getMessages, isLocale } from "./config";

export default getRequestConfig(async () => {
  // Middleware sets this header for every internally rewritten page request.
  const h = await headers();
  const locale = isLocale(h.get("x-punchy-locale")) ? (h.get("x-punchy-locale") as string) : defaultLocale;
  return { locale, messages: await getMessages(locale as "en" | "fr" | "es") };
});
