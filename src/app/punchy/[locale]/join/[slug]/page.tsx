import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { notFound } from "next/navigation";
import { prisma } from "@/lib/db";
import { csrfTokenForForm } from "@/lib/form-helpers";
import { qrDataUrl } from "@/lib/qr";
import { joinUrl } from "@/lib/urls";
import type { Locale } from "@/i18n/config";

export default async function JoinPage({ params, searchParams }: {
  params: Promise<{ locale: string; slug: string }>; searchParams: Promise<{ src?: string }>;
}) {
  const { locale: raw, slug } = await params;
  const { src } = await searchParams;
  const consentSource = src === "NFC_TAG" ? "NFC_TAG" : "JOIN_LINK";
  const locale = raw as Locale;
  const card = await prisma.card.findFirst({ where: { slug, isActive: true }, include: { business: true, texts: true } });
  if (!card) notFound();
  const t = await getTranslations({ locale, namespace: "join" });
  const common = await getTranslations({ locale, namespace: "common" });
  const jx = await getTranslations({ locale, namespace: "joinExtra" });
  const csrf = await csrfTokenForForm();
  const rules = card.rules as Record<string, unknown>;
  const text = card.texts.find((x) => x.locale === locale) ?? card.texts.find((x) => x.locale === card.defaultLocale);
  const qr = await qrDataUrl(joinUrl(slug, locale));
  const prefix = locale === "es" ? "" : `/${locale}`;

  return (
    <div className="container" style={{ padding: "40px 0" }}>
      <div className="grid-2">
        <div className="surface">
          <h1 style={{ fontSize: "2rem" }}>{t("title", { business: card.business.name })}</h1>
          <p className="muted">{t("sub")}</p>
          <p className="notice">{text?.rewardDescription ?? card.name}</p>
          <form action="/api/join" method="post">
            <input type="hidden" name="csrf" value={csrf} />
            <input type="hidden" name="slug" value={slug} />
            <input type="hidden" name="locale" value={locale} />
            <input type="hidden" name="consentSource" value={consentSource} />
            <div className="field"><label className="label" htmlFor="jname">{common("name")}</label><input id="jname" name="name" type="text" required /></div>
            <div className="field"><label className="label" htmlFor="jemail">{common("email")}</label><input id="jemail" name="email" type="email" required /></div>
            {rules.collectPhone === true && <div className="field"><label className="label" htmlFor="jphone">{common("phone")} <span className="hint">({common("optional")})</span></label><input id="jphone" name="phone" type="text" /></div>}
            {(rules.collectBirthday !== false) && <div className="field"><label className="label" htmlFor="jbday">{jx("birthday")}</label><input id="jbday" name="birthday" type="date" /><p className="hint">{jx("birthdayHint")}</p></div>}
            <div className="field">
              <label className="row" style={{ alignItems: "flex-start", gap: 10 }}>
                <input type="checkbox" name="marketingConsent" value="1" style={{ marginTop: 4 }} />
                <span>{t("consent")}</span>
              </label>
              <p className="hint">{t("consentHint")} {t("consentNote")}</p>
            </div>
            <button className="btn btn-primary" type="submit">{t("submit")}</button>
          </form>
          <p className="small" style={{ marginTop: 16 }}><Link href={`${prefix}/legal/privacy`}>{t("privacy")}</Link> · <Link href={`${prefix}/legal/terms`}>{t("terms")}</Link></p>
          <p className="small muted">{t("poweredBy")}</p>
        </div>
        <div>
          <div className="qr-box"><img src={qr} alt={t("walletTitle")} /></div>
          <p className="small muted">{joinUrl(slug, locale)}</p>
        </div>
      </div>
    </div>
  );
}