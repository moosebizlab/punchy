import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LocaleSwitcher } from "@/components/LocaleSwitcher";
import type { Locale } from "@/i18n/config";
import type { Entitlements } from "@/lib/entitlements";

/** Voler-style admin shell: fixed sidebar, top header bar, content column. */
function NavIcon({ name }: { name: string }) {
  const p: Record<string, string> = {
    overview: "M3 11 12 3l9 8v9a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1Z",
    customers: "M16 20v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2M9 10a4 4 0 1 0 0-8 4 4 0 0 0 0 8M22 20v-2a4 4 0 0 0-3-3.9M16 2.1a4 4 0 0 1 0 7.8",
    transactions: "M3 6h18M3 12h18M3 18h12M17 16l3 3-3 3",
    analytics: "M3 3v18h18M7 15l4-4 3 3 5-6",
    locations: "M12 21s7-6 7-11a7 7 0 1 0-14 0c0 5 7 11 7 11Z M12 10a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z",
    messages: "M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z",
    automations: "M13 2 3 14h8l-1 8 10-12h-8Z",
    designer: "M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z",
    settings: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6Z",
    scanner: "M3 7V5a2 2 0 0 1 2-2h2M17 3h2a2 2 0 0 1 2 2v2M21 17v2a2 2 0 0 1-2 2h-2M7 21H5a2 2 0 0 1-2-2v-2M3 12h18",
  };
  return <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={p[name] ?? p.overview} /></svg>;
}

export async function DashboardShell({ locale, ent, publicPath, children }: {
  locale: Locale; ent: Entitlements; publicPath: string; children: React.ReactNode;
}) {
  const t = await getTranslations({ locale, namespace: "dashboard" });
  const billing = await getTranslations({ locale, namespace: "billing" });
  const prefix = locale === "en" ? "" : `/${locale}`;
  const groups: { label: string; items: [string, string][] }[] = [
    { label: t("nav.overview"), items: [["overview", ""]] },
    { label: t("nav.manage"), items: [["customers", "customers"], ["transactions", "transactions"], ["analytics", "analytics"], ["locations", "locations"]] },
    { label: t("nav.grow"), items: [["messages", "messages"], ["automations", "automations"]] },
    { label: t("nav.configure"), items: [["designer", "designer"], ["settings", "settings"], ["scanner", "/scan"]] },
  ];
  const active = publicPath.replace(/^\/(fr|es)\//, "/").split("?")[0];
  return (
    <div className="admin">
      <aside className="admin-sidebar">
        <Link className="admin-brand" href={`${prefix}/dashboard`}>
          <span className="admin-brand-mark">P</span>
          <span>Punchy<small>by chicle.ca</small></span>
        </Link>
        <nav aria-label="Dashboard">
          {groups.map((g) => (
            <div className="admin-group" key={g.label}>
              <p className="admin-group-label">{g.label}</p>
              {g.items.map(([key, path]) => {
                const href = path.startsWith("/") ? `${prefix}${path}` : `${prefix}/dashboard${path ? `/${path}` : ""}`;
                const isActive = path === "" ? active === "/dashboard" : active.includes(path);
                return <Link key={key} className={`admin-link${isActive ? " active" : ""}`} href={href}>
                  <NavIcon name={key} />{t(`nav.${key}` as "nav.overview")}
                </Link>;
              })}
            </div>
          ))}
        </nav>
        <div className="admin-sidebar-foot">{ent.comped ? t("compedBadge") : ent.effectivePlan}</div>
      </aside>
      <div className="admin-main">
        <header className="admin-topbar">
          <strong>{t("title")}</strong>
          <div className="row" style={{ gap: 12 }}>
            <LocaleSwitcher locale={locale} publicPath={publicPath} />
            <form action="/api/auth/logout" method="post"><button className="btn btn-quiet" style={{ padding: "6px 12px" }} type="submit">{t("logout")}</button></form>
          </div>
        </header>
        <main className="admin-content">
          {ent.showTrialBanner && !ent.comped && (
            <div className="notice row" style={{ justifyContent: "space-between" }}>
              <span>{t("trialBanner", { days: ent.trialDaysLeft })}</span>
              <Link className="btn btn-primary" style={{ padding: "7px 16px" }} href={`${prefix}/dashboard/settings#plans`}>{t("trialBannerSubscribe")}</Link>
            </div>
          )}
          {ent.status === "PAST_DUE" && !ent.comped && (
            <div className="notice notice-warn">{t("pastDueBanner", { days: ent.pastDueGraceDaysLeft })} <Link href="/api/stripe/portal">{billing("portalTitle")}</Link></div>
          )}
          {ent.showReactivatePrompt && !ent.comped && (
            <div className="notice notice-warn row" style={{ justifyContent: "space-between" }}>
              <span>{t("readOnlyBanner")}</span>
              <Link className="btn btn-primary" style={{ padding: "7px 16px" }} href={`${prefix}/dashboard/settings#plans`}>{t("reactivate")}</Link>
            </div>
          )}
          {children}
        </main>
      </div>
    </div>
  );
}
