import { redirect } from "next/navigation";
import { dashboardContext } from "@/lib/dashboard";
import { DashboardShell } from "@/components/DashboardShell";
import { DashboardDock } from "@/components/DashboardDock";
import type { Locale } from "@/i18n/config";

export default async function DashboardLayout({ children, params }: { children: React.ReactNode; params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) redirect(locale === "en" ? "/login" : `/${locale}/login`);
  return <><DashboardShell locale={locale as Locale} ent={ctx.ent}>{children}</DashboardShell><DashboardDock locale={locale as Locale} /></>;
}
