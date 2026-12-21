import { getTranslations } from "next-intl/server";
import type { Locale } from "@/i18n/config";
import { absoluteUrl } from "@/lib/urls";

export default async function PrivacyPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "legal" });
  return (
    <div className="container" style={{ maxWidth: 760, padding: "48px 0" }}>
      <h1 style={{ fontSize: "2.2rem" }}>{t("privacyTitle")}</h1>
      <p className="muted">{t("privacyIntro")}</p>
      {["p1", "p2", "p3", "p4", "p5", "p6"].map((k) => <p key={k}>{t(k as "p1")}</p>)}
      <h2>{t("dataLocation")}</h2><p className="muted">{t("p4")}</p>
      <h2>{t("rights")}</h2>
      <p><a href={absoluteUrl("/api/privacy/export")}>{t("export")}</a> · <a href={absoluteUrl("/api/privacy/delete")}>{t("delete")}</a></p>
      <p className="small muted">{t("contact")} · {t("updated")}</p>
    </div>
  );
}
