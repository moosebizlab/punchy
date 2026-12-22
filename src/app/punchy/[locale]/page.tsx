import { getTranslations } from "next-intl/server";
import Link from "next/link";
import { LiveStampCard } from "@/components/LiveStampCard";
import { PLANS, PLAN_ORDER } from "@/lib/plans";
import { formatMoney } from "@/lib/format";
import type { Locale } from "@/i18n/config";

const CDN = "https://images.unsplash.com/";
const PHOTOS = {
  hero: "photo-1774619273339-5c39dff79ff1",
  counter: "photo-1598959652545-c0230cdbb01f",
  scan: "photo-1586864030218-6885c4d16684",
  owner: "photo-1764173039506-c5cc7b8ec14b",
  pastry: "photo-1583338917451-face2751d8d5",
  hands: "photo-1507915135761-41a0a222c709",
  bleedCafe: "photo-1554118811-1e0d58224f24",
  bleedBarista: "photo-1521017432531-fbd92d768814",
};

function photo(id: string, w: number) {
  const half = Math.round(w / 2);
  return {
    src: `${CDN}${id}?auto=format&fit=crop&w=${w}&q=80`,
    srcSet: `${CDN}${id}?auto=format&fit=crop&w=${half}&q=80 ${half}w, ${CDN}${id}?auto=format&fit=crop&w=${w}&q=80 ${w}w`,
  };
}

export default async function LandingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale: raw } = await params;
  const locale = raw as Locale;
  const t = await getTranslations({ locale });
  const x = await getTranslations({ locale, namespace: "landingExtra" });
  const prefix = locale === "en" ? "" : `/${locale}`;
  const visiblePlans = PLAN_ORDER.filter((p) => p !== "ELITE");
  const slugs = { STARTER: "starter", GROWTH: "growth", PRO: "pro" } as const;

  return (
    <>
      <section className="landing-hero">
        <div className="container grid-2">
          <div>
            <h1 data-reveal>{t("landing.hero.headline")}</h1>
            <p className="lede" data-reveal>{t("landing.hero.sub")}</p>
            <div className="row" style={{ marginTop: 24 }} data-reveal>
              <Link className="btn btn-primary" href={`${prefix}/signup`}>{t("landing.hero.cta")}</Link>
              <Link className="btn btn-ghost" href="#how">{t("landing.hero.secondary")}</Link>
            </div>
            <p className="small muted" style={{ marginTop: 16 }}>{t("landing.pricing.trialNote")}</p>
          </div>
          <div className="hero-photo-frame" data-reveal>
            <img {...photo(PHOTOS.hero, 900)} alt={x("altHero")} sizes="(max-width: 900px) 100vw, 45vw" loading="eager" decoding="async" />
            <div className="live-card">
              <LiveStampCard
                businessName="Demo Café" cardName={t("onboarding.preview.reward")}
                rewardText={t("landing.hero.sub")} tapLabel={x("liveThing")} readyLabel={t("card.rewardReady")}
              />
            </div>
          </div>
        </div>
      </section>

      <section className="band field-ink" id="how">
        <div className="container">
          <div className="section-head" data-reveal>
            <h2>{x("howTitle")}</h2>
            <p>{t("landing.howItWorks.title")}</p>
          </div>
          <div className="grid-3">
            {[1, 2, 3].map((n) => (
              <div key={n} data-reveal>
                <h3>{t(`landing.howItWorks.step${n}Title` as "landing.howItWorks.step1Title")}</h3>
                <p>{t(`landing.howItWorks.step${n}Body` as "landing.howItWorks.step1Body")}</p>
              </div>
            ))}
          </div>
          <div className="grid-2" style={{ marginTop: 56, alignItems: "center" }}>
            <img className="photo photo-32" data-reveal {...photo(PHOTOS.counter, 1000)} alt={x("altCounter")} sizes="(max-width: 640px) 100vw, 50vw" loading="lazy" decoding="async" />
            <div className="story-copy" data-reveal>
              <h2>{x("storyTitle")}</h2>
              <p>{x("storyBody")}</p>
              <p className="small">{t("landing.features.walletBody")}</p>
            </div>
          </div>
        </div>
      </section>


      <section className="full-bleed" aria-labelledby="bleed-title">
        <div className="bleed-media" data-parallax data-parallax-speed="0.16">
          <img {...photo(PHOTOS.bleedCafe, 1920)} alt={x("altBleed")} sizes="100vw" loading="lazy" decoding="async" />
        </div>
        <div className="container bleed-copy">
          <h2 id="bleed-title" data-reveal>{x("bleedTitle")}</h2>
          <p data-reveal>{x("bleedBody")}</p>
        </div>
      </section>

      <section className="band" id="features">
        <div className="container story-row">
          <div className="story-copy" data-reveal>
            <h2>{x("scanTitle")}</h2>
            <p>{x("scanBody")}</p>
            <ul className="feature-list">
              {["wallet", "qr", "scanner", "analytics", "languages"].map((k) => (
                <li key={k}><strong>{t(`landing.features.${k}Title` as "landing.features.walletTitle")}</strong>: {t(`landing.features.${k}Body` as "landing.features.walletBody")}</li>
              ))}
            </ul>
          </div>
          <div>
            <img className="photo photo-43" data-reveal {...photo(PHOTOS.scan, 1000)} alt={x("altScan")} sizes="(max-width: 900px) 100vw, 50vw" loading="lazy" decoding="async" />
            <p className="photo-caption">{x("photoNote")}</p>
          </div>
        </div>
      </section>

      <section className="band-tight">
        <div className="container grid-3">
          <img className="photo photo-43" data-reveal {...photo(PHOTOS.owner, 700)} alt={x("altOwner")} sizes="(max-width: 640px) 100vw, 33vw" loading="lazy" decoding="async" />
          <img className="photo photo-43" data-reveal {...photo(PHOTOS.pastry, 700)} alt={x("altPastry")} sizes="(max-width: 640px) 100vw, 33vw" loading="lazy" decoding="async" />
          <img className="photo photo-43" data-reveal {...photo(PHOTOS.hands, 700)} alt={x("altHands")} sizes="(max-width: 640px) 100vw, 33vw" loading="lazy" decoding="async" />
        </div>
      </section>

      <section className="band pricing-band" id="pricing">
        <div className="container">
          <div className="section-head" data-reveal>
            <h2>{t("landing.pricing.title")}</h2>
            <p>{t("landing.pricing.sub")}</p>
          </div>
          <div className="scroll-x">
            <table className="price-ledger">
              <tbody>
                <tr>
                  {visiblePlans.map((p) => (
                    <td key={p} data-reveal className={p === "PRO" ? "col-featured" : undefined}>
                      <div className="plan-name">{t(`landing.pricing.plans.${slugs[p]}.name` as "landing.pricing.plans.starter.name")}</div>
                      <p className="plan-price">{formatMoney(PLANS[p].monthlyCad, locale)} <small>{t("landing.pricing.perMonth")}</small></p>
                      <p className="plan-note">{t(`landing.pricing.plans.${slugs[p]}.for` as "landing.pricing.plans.starter.for")}<br />{t("landing.pricing.annualNote")}: {formatMoney(PLANS[p].annualCad, locale)}</p>
                      <ul>{[1, 2, 3, 4, 5, 6].map((n) => <li key={n}>{t(`landing.pricing.plans.${slugs[p]}.f${n}` as "landing.pricing.plans.starter.f1")}</li>)}</ul>
                      <Link className="btn btn-ghost" href={`${prefix}/signup`}>{t("landing.pricing.choosePlan")}</Link>
                    </td>
                  ))}
                </tr>
              </tbody>
            </table>
          </div>
          <p className="small" style={{ marginTop: 24 }}>{t("landing.pricing.taxNote")} {t("compliance.taxesNote")}</p>
          <p className="small">{x("comingSoon")}: {x("comingSoonNote")}</p>
        </div>
      </section>


      <section className="full-bleed full-bleed-end" aria-labelledby="bleed2-title">
        <div className="bleed-media" data-parallax data-parallax-speed="0.12">
          <img {...photo(PHOTOS.bleedBarista, 1920)} alt={x("altBleed2")} sizes="100vw" loading="lazy" decoding="async" />
        </div>
        <div className="container bleed-copy">
          <h2 id="bleed2-title" data-reveal>{x("bleed2Title")}</h2>
          <p data-reveal>{x("bleed2Body")}</p>
          <div className="row" data-reveal><Link className="btn btn-primary" href={`${prefix}/signup`}>{t("landing.hero.cta")}</Link></div>
        </div>
      </section>

      <section className="band" id="faq">
        <div className="container">
          <div className="section-head" data-reveal><h2>{t("landing.faq.title")}</h2></div>
          <div className="faq-list">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <details key={n} data-reveal>
                <summary>{t(`landing.faq.q${n}` as "landing.faq.q1")}</summary>
                <p>{t(`landing.faq.a${n}` as "landing.faq.a1")}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="band field-ink">
        <div className="container row" style={{ justifyContent: "space-between" }} data-reveal>
          <div><h2>{t("landing.cta.title")}</h2><p>{t("landing.cta.body")}</p></div>
          <Link className="btn btn-primary" href={`${prefix}/signup`}>{t("landing.cta.button")}</Link>
        </div>
        <div className="container"><p className="credits">{x("credits")}</p></div>
      </section>
    </>
  );
}
