import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { canAutomate } from "@/lib/capabilities";
import { prisma } from "@/lib/db";
import { AutomationsClient } from "@/components/AutomationsClient";
import type { Locale } from "@/i18n/config";

export default async function AutomationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "automationUi" });
  const keys = ["title", "sub", "birthday", "birthdayHint", "winback", "winbackHint", "nearReward", "nearRewardHint", "enabled", "delayDays", "bodies", "bodyEn", "bodyFr", "bodyEs", "save", "saved", "error", "upgrade", "note", "lastRun"] as const;
  const labels = Object.fromEntries(keys.map((k) => [k, t(k)]));
  const rows = await prisma.automation.findMany({ where: { businessId: ctx.business.id } });
  return <AutomationsClient labels={labels} initial={rows.map((r) => ({
    id: r.id, type: r.type, enabled: r.enabled, delayDays: r.delayDays,
    localizedBodies: r.localizedBodies as Record<string, string>, lastRunAt: r.lastRunAt?.toISOString() ?? null,
  }))} />;
}
