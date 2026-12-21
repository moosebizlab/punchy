import { getTranslations } from "next-intl/server";
import Link from "next/link";
import type { Locale } from "@/i18n/config";

export async function DashboardDock({ locale }: { locale: Locale }) {
  const t = await getTranslations({ locale, namespace: "dashboard.nav" });
  const prefix = locale === "en" ? "" : `/${locale}`;
  const items: [string, string][] = [
    ["overview", `${prefix}/dashboard`], ["customers", `${prefix}/dashboard/customers`],
    ["transactions", `${prefix}/dashboard/transactions`], ["analytics", `${prefix}/dashboard/analytics`],
    ["locations", `${prefix}/dashboard/locations`], ["messages", `${prefix}/dashboard/messages`],
    ["automations", `${prefix}/dashboard/automations`],
    ["designer", `${prefix}/dashboard/designer`], ["settings", `${prefix}/dashboard/settings`],
    ["scanner", `${prefix}/scan`],
  ];
  return (
    <nav className="dash-dock" aria-label="Dashboard">
      {items.map(([key, href]) => <Link key={key} href={href}>{t(key as "overview")}</Link>)}
    </nav>
  );
}
