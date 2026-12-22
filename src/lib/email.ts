import "server-only";
import { Resend } from "resend";
import { translate } from "./i18n-server";
import { absoluteUrl, localeUrl } from "./urls";
import { logger } from "./logger";
import type { Locale } from "@/i18n/config";

export type EmailTemplate =
  | "welcome" | "trialWillEnd" | "paymentFailed" | "receipt" | "visitReceipt";

export interface SentEmail { id: string; delivered: boolean }

/** Every transactional email is sent in the recipient's language. Marketing
 *  messages always carry the unsubscribe link (LFPDPPP). */
export async function sendEmail(params: {
  to: string;
  locale: Locale;
  template: EmailTemplate;
  values?: Record<string, string | number>;
  unsubscribeToken?: string;
  marketing?: boolean;
}): Promise<SentEmail> {
  const { locale, template } = params;
  const suffix = template[0].toUpperCase() + template.slice(1);
  const subject = await translate(locale, `emails.${template}Subject`);
  const body = await translate(locale, `emails.${template}Body`, params.values ?? {});
  const footer = await translate(locale, "emails.footer");
  const viewCard = await translate(locale, "emails.viewCard");
  const choosePlan = await translate(locale, "emails.choosePlan");
  const manageBilling = await translate(locale, "emails.manageBilling");
  const unsubscribeLabel = await translate(locale, "emails.unsubscribe");

  const links = [
    `<a href="${localeUrl(locale, "/dashboard/settings")}">${choosePlan}</a>`,
    `<a href="${localeUrl(locale, "/dashboard/settings")}">${manageBilling}</a>`,
    `<a href="${absoluteUrl("/api/privacy/unsubscribe")}">${viewCard}</a>`,
  ];
  if (params.unsubscribeToken || params.marketing) {
    const token = params.unsubscribeToken ? `?token=${encodeURIComponent(params.unsubscribeToken)}` : "";
    links.push(`<a href="${absoluteUrl(`/api/privacy/unsubscribe${token}`)}">${unsubscribeLabel}</a>`);
  }
  const html = `<div lang="${locale}" style="font-family:system-ui,sans-serif;max-width:560px;margin:auto">
    <h1 style="color:#00C2FF">${subject}</h1><p>${body}</p>
    <p>${links.join(" · ")}</p><hr/><p style="font-size:12px;color:#666">${footer}</p></div>`;

  if (process.env.EMAIL_MODE !== "live" || !process.env.RESEND_API_KEY) {
    logger.info("email.log_mode", { to: params.to, locale, template, subject });
    return { id: `log-${Date.now()}`, delivered: false };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM ?? "Punchy <hola@punchy.kormexai.com>",
    to: params.to,
    subject,
    html,
    replyTo: process.env.EMAIL_REPLY_TO,
  });
  if (error) {
    logger.error("email.failed", { to: params.to, template, error: String(error) });
    return { id: "error", delivered: false };
  }
  return { id: data?.id ?? "unknown", delivered: true };
}


/** Branded, owner-supplied marketing copy. LFPDPPP: unsubscribe link always included. */
export async function sendMarketingEmail(params: {
  to: string; locale: Locale; subject: string; body: string;
  businessName: string; brandColor: string; unsubscribeToken: string;
}): Promise<SentEmail> {
  const unsubscribeLabel = await translate(params.locale, "emails.unsubscribe");
  const footer = await translate(params.locale, "emails.footer");
  const unsub = absoluteUrl(`/api/privacy/unsubscribe?token=${encodeURIComponent(params.unsubscribeToken)}`);
  const html = `<div lang="${params.locale}" style="font-family:system-ui,sans-serif;max-width:560px;margin:auto">
    <h1 style="color:${params.brandColor}">${params.businessName}</h1>
    <h2>${params.subject}</h2><p>${params.body}</p>
    <hr/><p style="font-size:12px;color:#666">${footer} · <a href="${unsub}">${unsubscribeLabel}</a></p></div>`;
  if (process.env.EMAIL_MODE !== "live" || !process.env.RESEND_API_KEY) {
    logger.info("email.log_mode", { to: params.to, locale: params.locale, template: "marketing", subject: params.subject });
    return { id: `log-${Date.now()}`, delivered: false };
  }
  const resend = new Resend(process.env.RESEND_API_KEY);
  const { data, error } = await resend.emails.send({
    from: process.env.EMAIL_FROM ?? "Punchy <hola@punchy.kormexai.com>",
    to: params.to, subject: params.subject, html, replyTo: process.env.EMAIL_REPLY_TO,
  });
  if (error) { logger.error("email.failed", { to: params.to, template: "marketing", error: String(error) }); return { id: "error", delivered: false }; }
  return { id: data?.id ?? "unknown", delivered: true };
}

/** Transactional receipt after a scan — no marketing consent required. */
export async function sendReceiptEmail(params: {
  to: string; locale: Locale; name: string; businessName: string; brandColor: string;
  action: string; balance: string; when: string; location?: string;
}): Promise<SentEmail> {
  return sendEmail({
    to: params.to, locale: params.locale, template: "visitReceipt",
    values: { name: params.name, business: params.businessName, action: params.action, balance: params.balance, when: params.when, location: params.location ?? "" },
  });
}
