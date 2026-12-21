import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { MessagesClient } from "@/components/MessagesClient";
import type { Locale } from "@/i18n/config";

export default async function MessagesPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "messageUi" });
  const keys = ["title", "sub", "subject", "bodies", "bodyEn", "bodyFr", "bodyEs", "channel", "channelPush", "channelEmail", "location", "anyLocation", "radius", "send", "sent", "audience", "history", "empty", "consentNote", "proximityNote", "limitNote", "noLimit", "upgrade", "status", "sentCount", "date", "savedDraft", "segment", "segmentAll", "segmentNear", "segmentWinback"] as const;
  const labels = Object.fromEntries(keys.map((k) => [k, t(k)]));
  const [locations, audience] = await Promise.all([
    prisma.location.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "asc" } }),
    prisma.customer.count({ where: { businessId: ctx.business.id, marketingConsent: true } }),
  ]);
  const cap = ctx.ent.caps.pushMessagesPerMonth;
  return <MessagesClient labels={labels} locations={locations} audience={audience} cap={cap === Infinity ? 1000000 : Number(cap)} />;
}
