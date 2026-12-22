import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getOwnerSession } from "@/lib/auth";
import { csrfTokenForForm } from "@/lib/form-helpers";
import type { Locale } from "@/i18n/config";

export default async function SignupPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  if (await getOwnerSession()) redirect(`/dashboard`);
  const t = await getTranslations({ locale, namespace: "auth.signup" });
  const nav = await getTranslations({ locale, namespace: "nav" });
  const csrf = await csrfTokenForForm();
  const prefix = locale === "es" ? "" : `/${locale}`;
  return (
    <div className="container" style={{ maxWidth: 520, padding: "48px 0" }}>
      <div className="surface">
        <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
        <p className="muted">{t("sub")}</p>
        <div className="notice">{t("trialNote")}</div>
        <form action="/api/auth/signup" method="post">
          <input type="hidden" name="csrf" value={csrf} />
          <input type="hidden" name="locale" value={locale} />
          <div className="field"><label className="label" htmlFor="name">{t("name")}</label><input id="name" name="name" type="text" required autoComplete="name" /></div>
          <div className="field"><label className="label" htmlFor="businessName">{t("businessName")}</label><input id="businessName" name="businessName" type="text" required /></div>
          <div className="field"><label className="label" htmlFor="email">{t("email")}</label><input id="email" name="email" type="email" required autoComplete="email" /></div>
          <div className="field"><label className="label" htmlFor="password">{t("password")}</label><input id="password" name="password" type="password" required minLength={8} autoComplete="new-password" /></div>
          <button className="btn btn-primary" type="submit">{t("submit")}</button>
        </form>
        <p className="small" style={{ marginTop: 18 }}>{t("haveAccount")} <Link href={`${prefix}/login`}>{nav("signIn")}</Link></p>
        <p className="small muted"><Link href="/api/auth/google">{t("google")}</Link></p>
      </div>
    </div>
  );
}
