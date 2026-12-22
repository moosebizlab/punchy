import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { dashboardContext } from "@/lib/dashboard";
import { DashboardShell } from "@/components/DashboardShell";
import type { Locale } from "@/i18n/config";

export default async function DashboardLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) redirect(locale === "en" ? "/login" : `/${locale}/login`);
  const publicPath = (await headers()).get("x-punchy-public-path") ?? "/dashboard";
  return <DashboardShell locale={locale as Locale} ent={ctx.ent} publicPath={publicPath}>{children}</DashboardShell>;
}