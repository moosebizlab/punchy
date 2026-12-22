import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { dashboardContext } from "@/lib/dashboard";
import { prisma } from "@/lib/db";
import { DesignerClient } from "@/components/DesignerClient";
import { csrfTokenForForm } from "@/lib/form-helpers";
import { joinUrl, posterUrl } from "@/lib/urls";
import type { Locale } from "@/i18n/config";

export default async function DesignerPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const ctx = await dashboardContext();
  if (!ctx) redirect("/login");
  const t = await getTranslations({ locale: locale as Locale, namespace: "designer" });
  const on = await getTranslations({ locale: locale as Locale, namespace: "onboarding" });
  const common = await getTranslations({ locale: locale as Locale, namespace: "common" });
  const dx = await getTranslations({ locale: locale as Locale, namespace: "designerExtra" });
  const cards = await prisma.card.findMany({ where: { businessId: ctx.business.id }, include: { texts: true } });
  const csrf = await csrfTokenForForm();
  const card = cards[0];
  const cardView = card ? {
    id: card.id, name: card.name, slug: card.slug, type: card.type,
    design: card.design as Record<string, string>, rules: card.rules as Record<string, unknown>,
    texts: Object.fromEntries(card.texts.map((x) => [x.locale, { headerTitle: x.headerTitle, rewardDescription: x.rewardDescription, terms: x.terms }])),
  } : null;
  return <DesignerClient
    locale={locale as Locale} csrf={csrf} card={cardView} brandColor={ctx.business.brandColor}
    cardCount={cards.length} cardLimit={ctx.ent.caps.cards as number} logoUrl={ctx.business.logoUrl}
    joinUrl={card ? joinUrl(card.slug, locale as Locale) : ""}
    posterUrl={card ? posterUrl(card.slug, locale as Locale) : ""}
    labels={{
      title: t("title"), sub: t("sub"), tabs: [t("tabDesign"), t("tabRules"), t("tabTexts"), t("tabShare")],
      cardName: t("cardName"), type: t("type"), colors: t("colors"), logo: t("logo"),
      brandColor: t("brandColor"), backgroundColor: t("backgroundColor"), foregroundColor: t("foregroundColor"), labelColor: t("labelColor"),
      stampsRequired: t("stampsRequired"), pointsPerVisit: t("pointsPerVisit"),
      localizedTexts: t("localizedTexts"), fallbackNote: t("fallbackNote"),
      logoUpload: t("logoUpload"), stampIconTitle: t("stampIconTitle"), nfcLink: t("nfcLink"),
      suggestedTerms: t("suggestedTerms"), useSuggestedTerms: t("useSuggestedTerms"),
      heroUpload: t("heroUpload"), websiteLink: t("websiteLink"), passFieldsNote: t("passFieldsNote"),
      iconNames: { coffee: t("iconNames.coffee"), cookie: t("iconNames.cookie"), cake: t("iconNames.cake"), scissors: t("iconNames.scissors"), pizza: t("iconNames.pizza"), bread: t("iconNames.bread"), flower: t("iconNames.flower"), glass: t("iconNames.glass"), heart: t("iconNames.heart"), star: t("iconNames.star") },
      rewardDescription: t("rewardDescription"), terms: t("terms"), headerTitle: t("headerTitle"),
      shareTitle: t("shareTitle"), shareLink: t("shareLink"), qrPoster: t("qrPoster"),
      downloadPoster: t("downloadPoster"), copyLink: t("copyLink"), save: t("save"), saved: t("saved"),
      cardLimitReached: t("cardLimitReached"), preview: t("preview"),
      types: { STAMP: on("types.STAMP"), POINTS: on("types.POINTS"), MEMBERSHIP: on("types.MEMBERSHIP") },
      collectBirthday: dx("collectBirthday"), collectPhone: dx("collectPhone"), birthdayHint: dx("birthdayHint"),
      copy: common("copy"), copied: common("copied"), download: common("download"), error: common("error"),
    }}
  />;
}