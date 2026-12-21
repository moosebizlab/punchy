import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { csrfTokenForForm } from "@/lib/form-helpers";
import { PLANS, PLAN_ORDER } from "@/lib/plans";
import { formatMoney, formatDate } from "@/lib/format";
import { stripeLocale, type Locale } from "@/i18n/config";
import { PinReset } from "@/components/PinReset";

export default async function SettingsPage({ params, searchParams }: {
  params: Promise<{ locale: string }>; searchParams: Promise<{ billing?: string }>;
}) {
  const { locale } = await params;
  const { billing } = await searchParams;
  const ctx = await dashboardContext();
  if (!ctx) return null;
  const t = await getTranslations({ locale: locale as Locale, namespace: "dashboard.settings" });
  const b = await getTranslations({ locale: locale as Locale, namespace: "billing" });
  const st = await getTranslations({ locale: locale as Locale, namespace: "billing.statuses" });
  const sp = await getTranslations({ locale: locale as Locale, namespace: "staffPanel" });
  const csrf = await csrfTokenForForm();
  const prefix = locale === "en" ? "" : `/${locale}`;
  const sub = await prisma.subscription.findUnique({ where: { businessId: ctx.business.id } });
  const staff = await prisma.staffMember.findFirst({ where: { businessId: ctx.business.id } });
  return (
    <>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      {billing === "success" && <div className="notice notice-ok">{b("portalTitle")}</div>}
      {billing === "unconfigured" && <div className="notice notice-warn">{b("portalBody")}</div>}
      {billing === "comped" && <div className="notice notice-ok">{t("compedNote")}</div>}
      <div className="grid-2" style={{ marginTop: 20 }}>
        <div className="surface" id="plans">
          <h3>{t("billing")}</h3>
          <p className="small">{t("plan")}: <strong>{ctx.ent.effectivePlan}</strong> · {t("status")}: <strong>{st(ctx.ent.status as "TRIALING")}</strong></p>
          {sub?.trialEndsAt && <p className="small">{t("trialEnds")}: {formatDate(sub.trialEndsAt, locale as Locale)}</p>}
          <p className="hint">{b("taxNote")} · {t("promoNote")}</p>
          {ctx.ent.comped ? <div className="notice notice-ok">{t("compedNote")}</div> : <>
          <form action="/api/stripe/checkout" method="post" className="row">
            <input type="hidden" name="csrf" value={csrf} />
            <input type="hidden" name="locale" value={stripeLocale[locale as Locale]} />
            <label className="sr-only" htmlFor="plan">{b("subscribeTitle")}</label>
            <select id="plan" name="plan">{PLAN_ORDER.filter((p) => p !== "ELITE").map((p) => <option key={p} value={p}>{p} · {formatMoney(PLANS[p].monthlyCad, locale as Locale)}</option>)}</select>
            <select name="interval"><option value="monthly">{b("monthly")}</option><option value="annual">{b("annual")}</option></select>
            <button className="btn btn-primary" type="submit">{t("subscribe")}</button>
          </form>
          <p style={{ marginTop: 14 }}><a className="btn btn-quiet" href={`/api/stripe/portal?locale=${stripeLocale[locale as Locale]}`}>{t("portal")}</a></p>
          <p className="small muted">{b("portalBody")}</p>
          </>}
        </div>
        <div className="surface">
          <h3>{t("language")}</h3>
          <form action="/api/settings/update" method="post" className="row">
            <input type="hidden" name="csrf" value={csrf} />
            <label className="sr-only" htmlFor="lang">{t("language")}</label>
            <select id="lang" name="locale">
              <option value="en" selected={locale === "en"}>English</option>
              <option value="fr" selected={locale === "fr"}>Français</option>
              <option value="es" selected={locale === "es"}>Español</option>
            </select>
            <button className="btn btn-quiet" type="submit">{t("save")}</button>
          </form>
          <h3 style={{ marginTop: 26 }}>{ctx.business.name}</h3>
          <p className="small muted">{ctx.business.slug}</p>
          <p className="small">{staff?.name ?? ""}</p>
          <PinReset label={sp("reset")} />
        </div>
      </div>
      <div className="surface" style={{ marginTop: 24 }}>
        <h3>{sp("title")}</h3>
        <p className="muted">{sp("note")}</p>
        <div className="row" style={{ marginTop: 12 }}>
          <a className="btn btn-primary" href={`${prefix}/scan`}>{sp("scanner")}</a>
          <PinReset label={sp("reset")} />
        </div>
        <p className="small" style={{ marginTop: 14 }}>{sp("slug")}: <strong>{ctx.business.slug}</strong></p>
        <p className="hint">{sp("pinHint")}</p>
      </div>
    </>
  );
}