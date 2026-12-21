import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { overview } from "@/lib/analytics";
import type { Locale } from "@/i18n/config";

export default async function AnalyticsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "dashboard.analytics" });
  const ov = await getTranslations({ locale: locale as Locale, namespace: "dashboard.overview" });
  const data = await overview(ctx.business.id);
  return (
    <>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      <p className="muted">{t("chartNote")} · {ov("repeatRateNote")}</p>
      <div className="metrics" style={{ marginTop: 20 }}>
        <div className="metric"><strong>{data.newMembers}</strong><span className="small muted">{ov("newMembers")}</span></div>
        <div className="metric"><strong>{data.visits}</strong><span className="small muted">{ov("visits")}</span></div>
        <div className="metric"><strong>{data.redemptions}</strong><span className="small muted">{ov("redemptions")}</span></div>
        <div className="metric"><strong>{Math.round(data.repeatRate * 100)}%</strong><span className="small muted">{ov("repeatRate")}</span></div>
      </div>
    </>
  );
}
