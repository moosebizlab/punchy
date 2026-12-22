import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { defaultLocale, type Locale } from "@/i18n/config";

export async function SiteFooter({ locale, publicPath }: { locale: Locale; publicPath: string }) {
  const t = await getTranslations({ locale, namespace: "footer" });
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return (
    <footer className="site-footer">
      <div className="container grid-3">
        <div>
          <span className="wordmark" style={{ color: "var(--surface)" }}>Punchy<span>.</span></span>
          <p className="small">{t("tagline")}</p>
          <p className="small">{t("madeBy")}</p>
        </div>
        <div>
          <h3>{t("product")}</h3>
          <p><Link href={`${prefix}/#features`}>{t("tagline")}</Link></p>
          <p><Link href={`${prefix}/#pricing`}>{t("legal")}</Link></p>
        </div>
        <div>
          <h3>{t("legal")}</h3>
          <p><Link href={`${prefix}/legal/privacy`}>{t("privacy")}</Link></p>
          <p><Link href={`${prefix}/legal/terms`}>{t("terms")}</Link></p>
          <LocaleSwitcher locale={locale} publicPath={publicPath} />
        </div>
      </div>
    </footer>
  );
}
