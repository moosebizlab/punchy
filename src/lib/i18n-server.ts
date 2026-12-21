import "server-only";
import { getMessages, type Locale } from "@/i18n/config";

function lookup(messages: Record<string, unknown>, path: string): unknown {
  return path.split(".").reduce<unknown>((acc, part) => (acc && typeof acc === "object" ? (acc as Record<string, unknown>)[part] : undefined), messages);
}

/** Server-side message lookup with {placeholder} interpolation. Used by emails, PDFs and wallet strings. */
export async function translate(locale: Locale, key: string, params: Record<string, string | number> = {}): Promise<string> {
  const messages = (await getMessages(locale)) as Record<string, unknown>;
  const raw = lookup(messages, key);
  if (typeof raw !== "string") return key;
  return raw.replace(/\{(\w+)\}/g, (_, name: string) => String(params[name] ?? `{${name}}`));
}
