import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { defaultLocale } from "@/i18n/config";

export default async function NotFound() {
  const t = await getTranslations({ locale: defaultLocale, namespace: "errors" });
  return (
    <div className="container" style={{ padding: "80px 0", textAlign: "center" }}>
      <h1>404</h1><p>{t("notFound")}</p><Link className="btn btn-primary" href="/">{t("generic")}</Link>
    </div>
  );
}
