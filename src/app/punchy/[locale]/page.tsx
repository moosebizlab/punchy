import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { CardPreview } from "@/components/CardPreview";
import { PLANS, PLAN_ORDER } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/i18n/config";

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = await getTranslations({ locale });
  const prefix = locale === "en" ? "" : `/${locale}`;
  const planSlugs = ["starter", "growth", "pro", "elite"] as const;

  return (
    <>
      <section className="hero">
        <div className="container grid-2">
          <div>
            <h1>{t("landing.hero.headline")}</h1>
            <p className="lede">{t("landing.hero.sub")}</p>
            <div className="row">
              <Link className="btn btn-primary" href={`${prefix}/signup`}>{t("landing.hero.cta")}</Link>
              <Link className="btn btn-ghost" href="#how">{t("landing.hero.secondary")}</Link>
            </div>
            <p className="small muted" style={{ marginTop: 14 }}>{t("landing.pricing.trialNote")}</p>
          </div>
          <div className="row" style={{ justifyContent: "center" }}>
            <CardPreview businessName="Demo Café" cardName="Coffee Club" stamps={7} required={10} rewardText={t("onboarding.preview.reward")} locale={locale} />
          </div>
        </div>
      </section>

      <section className="section-alt section" id="how">
        <div className="container">
          <h2>{t("landing.howItWorks.title")}</h2>
          <div className="grid-3" style={{ marginTop: 28 }}>
            {[1, 2, 3].map((n) => (
              <div className="panel" key={n}>
                <span className="step-no">0{n}</span>
                <h3>{t(`landing.howItWorks.step${n}Title` as "landing.howItWorks.step1Title")}</h3>
                <p className="muted">{t(`landing.howItWorks.step${n}Body` as "landing.howItWorks.step1Body")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section" id="features">
        <div className="container">
          <h2>{t("landing.features.title")}</h2>
          <div className="grid-3" style={{ marginTop: 28 }}>
            {["wallet", "qr", "scanner", "analytics", "languages", "billing"].map((k) => (
              <div className="panel" key={k}>
                <h3>{t(`landing.features.${k}Title` as "landing.features.walletTitle")}</h3>
                <p className="muted">{t(`landing.features.${k}Body` as "landing.features.walletBody")}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="section-alt section" id="pricing">
        <div className="container">
          <h2>{t("landing.pricing.title")}</h2>
          <p className="muted">{t("landing.pricing.sub")}</p>
          <div className="grid-4" style={{ marginTop: 28 }}>
            {PLAN_ORDER.map((plan, i) => {
              const slug = planSlugs[i];
              return (
                <div className="panel price-card" key={plan}>
                  <h3>{t(`landing.pricing.plans.${slug}.name` as "landing.pricing.plans.starter.name")}</h3>
                  <p className="small muted">{t(`landing.pricing.plans.${slug}.for` as "landing.pricing.plans.starter.for")}</p>
                  <p className="price">{formatMoney(PLANS[plan].monthlyCad, locale)} <small>{t("landing.pricing.perMonth")}</small></p>
                  <p className="small muted">{t("landing.pricing.annualNote")}: {formatMoney(PLANS[plan].annualCad, locale)}</p>
                  <ul>{[1, 2, 3, 4, 5, 6].map((n) => (
                    <li key={n} className="small">{t(`landing.pricing.plans.${slug}.f${n}` as "landing.pricing.plans.starter.f1")}</li>
                  ))}</ul>
                  <Link className="btn btn-quiet" href={`${prefix}/signup`}>{t("landing.pricing.choosePlan")}</Link>
                </div>
              );
            })}
          </div>
          <p className="small muted" style={{ marginTop: 18 }}>{t("landing.pricing.taxNote")} {t("compliance.taxesNote")}</p>
        </div>
      </section>

      <section className="section" id="faq">
        <div className="container">
          <h2>{t("landing.faq.title")}</h2>
          <div className="stack" style={{ marginTop: 28 }}>
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <details className="panel" key={n}>
                <summary style={{ cursor: "pointer", fontWeight: 600 }}>{t(`landing.faq.q${n}` as "landing.faq.q1")}</summary>
                <p className="muted" style={{ marginTop: 10 }}>{t(`landing.faq.a${n}` as "landing.faq.a1")}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="section-alt section">
        <div className="container row" style={{ justifyContent: "space-between" }}>
          <div><h2>{t("landing.cta.title")}</h2><p>{t("landing.cta.body")}</p></div>
          <Link className="btn btn-primary" href={`${prefix}/signup`}>{t("landing.cta.button")}</Link>
        </div>
      </section>
    </>
  );
}
