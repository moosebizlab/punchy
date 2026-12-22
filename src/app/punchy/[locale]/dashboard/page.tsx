import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { dashboardContext } from "@/lib/dashboard";
import { overview, visitsByDay } from "@/lib/analytics";
import { prisma } from "@/lib/db";
import { CardPreview } from "@/components/CardPreview";
import { joinUrl, posterUrl } from "@/lib/urls";
import { formatDateTime } from "@/lib/format";
import type { Locale } from "@/i18n/config";

export default async function DashboardPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const loc = locale as Locale;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: loc, namespace: "dashboard" });
  const tx = await getTranslations({ locale: loc, namespace: "card.tx" });
  const prefix = loc === "es" ? "" : `/${loc}`;
  const [data, chart, recent, activity, card] = await Promise.all([
    overview(ctx.business.id),
    visitsByDay(ctx.business.id),
    prisma.customer.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" }, take: 5 }),
    prisma.transaction.findMany({ where: { businessId: ctx.business.id }, orderBy: { createdAt: "desc" }, take: 6, include: { customer: true } }),
    prisma.card.findFirst({ where: { businessId: ctx.business.id }, include: { texts: true } }),
  ]);
  const design = (card?.design ?? {}) as Record<string, string>;
  const rules = (card?.rules ?? {}) as Record<string, unknown>;
  const cardText = card?.texts.find((x) => x.locale === loc) ?? card?.texts[0];
  const join = card ? joinUrl(card.slug, loc) : "";

  return (
    <>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div>
          <h1 style={{ fontSize: "2.4rem", marginBottom: 8 }}>{t("title")}</h1>
          <p className="muted" style={{ marginBottom: 0 }}>{t("welcome", { name: ctx.business.name })} · {t("overview.last30")}</p>
        </div>
        {ctx.ent.comped && <span className="tag">{t("compedBadge")}</span>}
      </div>

      {ctx.ent.comped && <div className="notice notice-ok" style={{ marginTop: 20 }}>{t("compedNote")}</div>}

      <div className="row" style={{ marginTop: 24 }}>
        {card && <a className="btn btn-primary" href={join}>{t("shareCard")}</a>}
        <Link className="btn btn-ghost" href={`${prefix}/scan`}>{t("openScanner")}</Link>
        <Link className="btn btn-quiet" href={`${prefix}/dashboard/designer`}>{t("editCard")}</Link>
      </div>

      <div className="dash-band" data-reveal>
        <div>
          <h2>{t("totalCustomers")}</h2>
          <strong>{data.totalCustomers}</strong>
          <p className="small" style={{ margin: "8px 0 0" }}>{t("thisWeek")}: {chart.reduce((a, b) => a + b.count, 0)} {t("chartTitle").toLowerCase()}</p>
        </div>
        <div style={{ minWidth: 260, flex: 1 }}>
          <p className="label">{t("chartTitle")}</p>
          <div className="chart" role="img" aria-label={t("chartTitle")}>
            {chart.map((d, i) => (
              <div className="chart-col" key={i}>
                <span className="small">{d.count || ""}</span>
                <div className="chart-bar" style={{ height: `${Math.max(2, Math.min(70, d.count * 12))}px` }} />
                <span className="chart-label">{d.label}</span>
              </div>
            ))}
          </div>
        </div>
      </div>

      <div className="stat-grid" data-reveal>
        {[["newMembers", data.newMembers, "◉"], ["visits", data.visits, "↗"], ["redemptions", data.redemptions, "★"], ["repeatRate", `${Math.round(data.repeatRate * 100)}%`, "↺"]].map(([key, value, icon]) => (
          <div className="stat-card" key={key as string}>
            <span className="stat-icon" aria-hidden="true">{icon}</span>
            <div><strong>{value}</strong><span>{t(`overview.${key}` as "overview.newMembers")}</span></div>
          </div>
        ))}
      </div>

      <div className="grid-2" style={{ marginTop: 32 }}>
        <div className="panel">
          <h3>{t("yourCard")}</h3>
          {card ? (
            <>
              <CardPreview
                businessName={ctx.business.name} cardName={card.name}
                brandColor={design.brandColor ?? ctx.business.brandColor}
                stamps={0} required={Number(rules.stampsRequired ?? 10)}
                rewardText={cardText?.rewardDescription ?? ""} locale={loc} logoUrl={ctx.business.logoUrl} stampIcon={(rules.stampIcon as import("@/components/StampIcon").StampIconId) ?? "coffee"}
              />
              <p className="small muted" style={{ marginTop: 16, overflowWrap: "anywhere" }}>{join}</p>
              <a className="btn btn-quiet" style={{ marginTop: 8, padding: "8px 16px" }} href={posterUrl(card.slug, loc)}>{t("shareCard")}</a>
            </>
          ) : <p className="muted">{t("noCard")}</p>}
        </div>
        <div className="panel">
          <div className="row" style={{ justifyContent: "space-between" }}>
            <h3>{t("recentActivity")}</h3>
            <Link className="small" href={`${prefix}/dashboard/transactions`}>{t("viewAll")}</Link>
          </div>
          {activity.length === 0 ? <p className="muted">{t("noActivity")}</p> : (
            <div className="scroll-x"><table><tbody>
              {activity.map((r) => (
                <tr key={r.id}>
                  <td>{r.customer.name}</td>
                  <td>{tx(r.type as "STAMP")}</td>
                  <td className="small muted">{formatDateTime(r.createdAt, loc)}</td>
                </tr>
              ))}
            </tbody></table></div>
          )}
        </div>
      </div>

      <div className="panel" style={{ marginTop: 24 }}>
        <div className="row" style={{ justifyContent: "space-between" }}>
          <h3>{t("recentCustomers")}</h3>
          <Link className="small" href={`${prefix}/dashboard/customers`}>{t("viewAll")}</Link>
        </div>
        {recent.length === 0 ? <p className="muted">{t("customers.empty")}</p> : (
          <ul>{recent.map((c) => <li key={c.id}>{c.name} · <span className="muted small">{c.email}</span></li>)}</ul>
        )}
      </div>
    </>
  );
}
