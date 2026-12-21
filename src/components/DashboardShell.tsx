import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";
import type { Entitlements } from "@/lib/entitlements";

export async function DashboardShell({ locale, ent, children }: { locale: Locale; ent: Entitlements; children: React.ReactNode }) {
  const t = await getTranslations({ locale, namespace: "dashboard" });
  const billing = await getTranslations({ locale, namespace: "billing" });
  const prefix = locale === "en" ? "" : `/${locale}`;
  const nav: [string, string][] = [
    ["overview", ""], ["customers", "customers"], ["transactions", "transactions"],
    ["analytics", "analytics"], ["locations", "locations"], ["messages", "messages"], ["automations", "automations"],
    ["designer", "designer"], ["settings", "settings"], ["scanner", "/scan"],
  ];
  return (
    <div className="container dash">
      <aside>
        <nav className="dash-nav" aria-label="Dashboard">
          {nav.map(([key, path]) => (
            <Link key={key} href={path.startsWith("/") ? `${prefix}${path}` : `${prefix}/dashboard${path ? `/${path}` : ""}`}>
              {t(`nav.${key}` as "nav.overview")}
            </Link>
          ))}
        </nav>
      </aside>
      <div>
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
      </div>
    </div>
  );
}
