import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { overview } from "@/lib/analytics";
import { prisma } from "@/lib/db";
import type { Locale } from "@/i18n/config";

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "dashboard" });
  const data = await overview(ctx.business.id);
  const recent = await prisma.customer.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" }, take: 5 });
  return (
    <>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      <p className="muted">{t("welcome", { name: ctx.business.name })} · {t("overview.last30")}</p>
      <div className="metrics" style={{ marginTop: 22 }}>
        {[["newMembers", data.newMembers], ["visits", data.visits], ["redemptions", data.redemptions], ["repeatRate", `${Math.round(data.repeatRate * 100)}%`]].map(([key, value]) => (
          <div className="metric" key={key as string}><strong>{value}</strong><span className="small muted">{t(`overview.${key}` as "overview.newMembers")}</span></div>
        ))}
      </div>
      <div className="panel" style={{ marginTop: 24 }}>
        <h3>{t("nav.customers")}</h3>
        {recent.length === 0 ? <p className="muted">{t("customers.empty")}</p> : (
          <ul>{recent.map((c) => <li key={c.id}>{c.name} · <span className="muted small">{c.email}</span></li>)}</ul>
        )}
      </div>
    </>
  );
}
