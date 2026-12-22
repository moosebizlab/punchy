import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LocaleSwitcher } from "./LocaleSwitcher";
import { getOwnerSession } from "@/lib/auth";
import { defaultLocale, type Locale } from "@/i18n/config";

export async function SiteHeader({ locale, publicPath }: { locale: Locale; publicPath: string }) {
  const t = await getTranslations({ locale, namespace: "nav" });
  const session = await getOwnerSession();
  const prefix = locale === defaultLocale ? "" : `/${locale}`;
  return (
    <header className="site-header">
      <div className="container row">
        <Link className="wordmark" href={prefix || "/"}>Punchy<span>.</span></Link>
        <nav className="site-nav" aria-label="Main">
          <Link href={`${prefix}/#features`}>{t("features")}</Link>
          <Link href={`${prefix}/#how`}>{t("howItWorks")}</Link>
          <Link href={`${prefix}/#pricing`}>{t("pricing")}</Link>
          <Link href={`${prefix}/#faq`}>{t("faq")}</Link>
          {session
            ? <><Link href={`${prefix}/dashboard`}>{t("dashboard")}</Link><form action="/api/auth/logout" method="post"><button className="btn btn-quiet" style={{ padding: "6px 14px" }} type="submit">{t("signOut")}</button></form></>
            : <><Link href={`${prefix}/login`}>{t("signIn")}</Link><Link className="btn btn-primary" style={{ padding: "8px 18px" }} href={`${prefix}/signup`}>{t("startTrial")}</Link></>}
          <LocaleSwitcher locale={locale} publicPath={publicPath} />
        </nav>
      </div>
    </header>
  );
}
