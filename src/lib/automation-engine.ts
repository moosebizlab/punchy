import "server-only";
import { prisma } from "@/lib/db";
import { entitlements } from "@/lib/entitlements";
import { canAutomate } from "@/lib/capabilities";
import { isEligible, type AutomationType, type Candidate } from "@/lib/automation";
import { pickBody, type LocalizedBodies } from "@/lib/messages";
import { computeState, type TxLike } from "@/lib/rewards";
import { sendWalletMessage } from "@/lib/wallet";
import { sendMarketingEmail } from "@/lib/email";
import { logger } from "@/lib/logger";
import type { Locale } from "@/i18n/config";

/** Daily sweep: birthday, win-back and near-reward campaigns, in each customer's language. */
export async function runAutomationCron(now = new Date()) {
  const automations = await prisma.automation.findMany({
    where: { enabled: true }, include: { business: { include: { subscription: true } }, card: true },
  });
  let sent = 0; let skipped = 0;
  for (const a of automations) {
    const sub = a.business.subscription;
    const ent = entitlements({
      plan: (sub?.plan ?? "PRO") as "STARTER" | "GROWTH" | "PRO" | "ELITE",
      status: (sub?.status ?? "TRIALING") as "TRIALING" | "ACTIVE" | "PAST_DUE" | "CANCELED" | "EXPIRED",
      comped: sub?.comped ?? false, now,
    });
    if (!canAutomate(ent)) { skipped++; continue; }
    const customers = await prisma.customer.findMany({
      where: { businessId: a.businessId, marketingConsent: true },
      include: { transactions: true, passes: true, messageDeliveries: true },
    });
    const bodies = a.localizedBodies as LocalizedBodies;
    const recentCutoff = new Date(now.getTime() - 7 * 86_400_000);
    const message = await prisma.message.create({ data: {
      businessId: a.businessId, subject: a.type, localizedBodies: JSON.parse(JSON.stringify(bodies)),
      channel: "AUTOMATED", status: "SENT", sentAt: now, locationId: null,
    } });
    let sentForThis = 0;
    for (const c of customers) {
      const txs = [...c.transactions].sort((x, y) => x.createdAt.getTime() - y.createdAt.getTime()) as unknown as TxLike[];
      const state = computeState(txs);
      const required = Number((a.card?.rules as Record<string, unknown> | null)?.stampsRequired ?? 10);
      const candidate: Candidate = {
        id: c.id, email: c.email, name: c.name, preferredLocale: c.preferredLocale as Locale,
        marketingConsent: c.marketingConsent, birthday: c.birthday,
        lastScanAt: txs.length ? new Date(txs[txs.length - 1].createdAt) : null,
        stamps: state.stamps, stampsRequired: required,
        deliveredRecently: c.messageDeliveries.some((d) => d.createdAt >= recentCutoff && d.channel === "AUTOMATED"),
      };
      if (!isEligible(a.type as AutomationType, candidate, now, a.delayDays)) continue;
      const picked = pickBody(bodies, c.preferredLocale as Locale, a.business.defaultLocale as Locale);
      if (!picked) continue;
      try {
        for (const pass of c.passes) await sendWalletMessage(pass.serialNumber, bodies);
        await sendMarketingEmail({
          to: c.email, locale: picked.locale, subject: picked.body.slice(0, 60), body: picked.body,
          businessName: a.business.name, brandColor: a.business.brandColor, unsubscribeToken: c.unsubscribeToken,
        });
        await prisma.messageDelivery.create({ data: {
          businessId: a.businessId, messageId: message.id, customerId: c.id,
          locale: picked.locale, channel: "AUTOMATED", status: "SENT",
        } });
        sentForThis++; sent++;
      } catch (error) { logger.warn("automation.delivery_failed", { automationId: a.id, customerId: c.id, error: String(error) }); }
    }
    await prisma.message.update({ where: { id: message.id }, data: { sentCount: sentForThis } });
    await prisma.automation.update({ where: { id: a.id }, data: { lastRunAt: now } });
  }
  logger.info("automation.cron", { sent, skipped });
  return { ok: true, automations: automations.length, sent, skipped };
}
