import { getTranslations } from "next-intl/server";
import { getStaffSession } from "@/lib/auth";
import { ScannerClient } from "@/components/ScannerClient";
import type { Locale } from "@/i18n/config";

export const metadata = { title: "Staff scanner", manifest: "/manifest.webmanifest" };

export default async function ScanPage({ params }: { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  const t = await getTranslations({ locale: locale as Locale, namespace: "scanner" });
  const sx = await getTranslations({ locale: locale as Locale, namespace: "scannerUi" });
  const common = await getTranslations({ locale: locale as Locale, namespace: "common" });
  const session = await getStaffSession();
  return <ScannerClient authenticated={Boolean(session)} locale={locale as Locale} labels={{
    title: t("title"), loginTitle: t("loginTitle"), pin: t("pin"), loginSubmit: t("loginSubmit"),
    loginError: t("loginError"), cameraTitle: t("cameraTitle"), cameraEnable: t("cameraEnable"),
    cameraManual: t("cameraManual"), manualPlaceholder: t("manualPlaceholder"), scanError: t("scanError"),
    actions: { STAMP: t("actions.STAMP"), POINTS: t("actions.POINTS"), REDEEM: t("actions.REDEEM"), VOID: t("actions.VOID") },
    state: { stamps: t("state.stamps"), points: t("state.points"), rewardReady: t("state.rewardReady"), lastScan: t("state.lastScan") },
    messages: {
      success: t("messages.success"), cooldown: t("messages.cooldown"), readOnly: t("messages.readOnly"),
      notFound: t("messages.notFound"), error: t("messages.error"), voided: t("messages.voided"),
      nothingToVoid: t("messages.nothingToVoid"),
    },
    logout: t("logout"), installHint: t("installHint"), validation: common("error"),
    cameraReady: t("cameraReady"), cameraDenied: t("cameraDenied"), scanning: t("scanning"),
    codeLabel: t("codeLabel"), businessLabel: t("businessLabel"),
    locationLabel: sx("location"), noLocation: sx("noLocation"),
  }} />;
}
