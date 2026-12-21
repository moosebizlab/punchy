import { intlLocale, type Locale } from "@/i18n/config";

export function formatMoney(cad: number, locale: Locale = "en"): string {
  return new Intl.NumberFormat(intlLocale[locale], { style: "currency", currency: "CAD" }).format(cad);
}

export function formatDate(date: Date | string, locale: Locale = "en"): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(intlLocale[locale], { dateStyle: "medium" }).format(d);
}

export function formatDateTime(date: Date | string, locale: Locale = "en"): string {
  const d = date instanceof Date ? date : new Date(date);
  return new Intl.DateTimeFormat(intlLocale[locale], { dateStyle: "medium", timeStyle: "short" }).format(d);
}
