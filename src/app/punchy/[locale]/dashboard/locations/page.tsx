import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { LocationsClient } from "@/components/LocationsClient";
import type { Locale } from "@/i18n/config";

export default async function LocationsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "locations" });
  const keys = ["title", "sub", "name", "address", "latitude", "longitude", "radius", "radiusHint", "add", "save", "delete", "empty", "saved", "error", "coordsHint"] as const;
  const labels = Object.fromEntries(keys.map((k) => [k, t(k)]));
  return <LocationsClient labels={labels} />;
}
