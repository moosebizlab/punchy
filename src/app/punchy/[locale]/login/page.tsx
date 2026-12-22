import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwnerSession } from "@/lib/auth";
import { csrfTokenForForm } from "@/lib/form-helpers";
import type { Locale } from "@/i18n/config";

export default async function LoginPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  if (await getOwnerSession()) redirect(`/dashboard`);
  const t = await getTranslations({ locale, namespace: "auth.login" });
  const nav = await getTranslations({ locale, namespace: "nav" });
  const common = await getTranslations({ locale, namespace: "common" });
  const csrf = await csrfTokenForForm();
  const prefix = locale === "es" ? "" : `/${locale}`;
  return (
    <div className="container" style={{ maxWidth: 480, padding: "48px 0" }}>
      <div className="surface">
        <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
        <p className="muted">{t("sub")}</p>
        <form action="/api/auth/login" method="post">
          <input type="hidden" name="csrf" value={csrf} />
          <input type="hidden" name="locale" value={locale} />
          <div className="field"><label className="label" htmlFor="email">{common("email")}</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
          <div className="field"><label className="label" htmlFor="password">{common("password")}</label><input id="password" name="password" type="password" required autoComplete="current-password" /></div>
          <button className="btn btn-primary" type="submit">{t("submit")}</button>
        </form>
        <p className="small" style={{ marginTop: 18 }}>{t("noAccount")} <Link href={`${prefix}/signup`}>{nav("startTrial")}</Link></p>
      </div>
    </div>
  );
}
