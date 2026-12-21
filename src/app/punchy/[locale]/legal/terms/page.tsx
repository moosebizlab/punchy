import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";

export default async function TermsPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "legal" });
  return (
    <div className="container" style={{ maxWidth: 760, padding: "48px 0" }}>
      <h1 style={{ fontSize: "2.2rem" }}>{t("termsTitle")}</h1>
      {["terms1", "terms2", "terms3", "terms4"].map((k) => <p key={k}>{t(k as "terms1")}</p>)}
      <p className="small muted">{t("updated")}</p>
    </div>
  );
}
