import { redirect } from "next/navigation";
import { getOwnerSession } from "@/lib/auth";
import { getTranslations } from "next-intl/server";
import { OnboardingWizard } from "@/components/OnboardingWizard";
import { csrfTokenForForm } from "@/lib/form-helpers";
import type { Locale } from "@/i18n/config";

export default async function OnboardingPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const session = await getOwnerSession();
  if (!session) redirect("/login");
  const t = await getTranslations({ locale: locale as Locale, namespace: "onboarding" });
  const common = await getTranslations({ locale: locale as Locale, namespace: "common" });
  const csrf = await csrfTokenForForm();
  return <OnboardingWizard locale={locale as Locale} csrf={csrf} labels={{
    title: t("title"), sub: t("sub"), steps: [t("step1"), t("step2"), t("step3"), t("step4")],
    businessName: t("businessName"), logo: t("logo"), logoHint: t("logoHint"), brandColor: t("brandColor"),
    rewardRule: t("rewardRule"), defaultLanguage: t("defaultLanguage"), livePreview: t("livePreview"),
    finish: t("finish"), next: t("next"), skip: t("skip"),
    types: { STAMP: t("types.STAMP"), POINTS: t("types.POINTS"), MEMBERSHIP: t("types.MEMBERSHIP") },
    stampsRequired: t("stampsRequired"), pointsPerVisit: t("pointsPerVisit"),
    rewardDescription: t("rewardDescription"), terms: t("terms"),
    reward: t("preview.reward"), save: common("save"), loading: common("loading"), error: common("error"),
  }} />;
}
