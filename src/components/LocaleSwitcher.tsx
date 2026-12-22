"use client";
import { useTranslations } from "next-intl";
import { locales, localeLabels, defaultLocale, type Locale } from "@/i18n/config";

export function LocaleSwitcher({ locale, publicPath }: { locale: Locale; publicPath: string }) {
  const t = useTranslations("languageSwitcher");
  const clean = publicPath.replace(/^\/(en|fr)(?=\/|$)/, "") || "/";
  if (locales.length < 2) return null;
  return (
    <label className="row small" style={{ gap: 6 }}>
      <span className="small">{t("label")}</span>
      <select
        aria-label={t("title")}
        value={locale}
        style={{ width: "auto", padding: "6px 8px" }}
        onChange={(event) => {
          const next = event.target.value as Locale;
          document.cookie = `punchy_locale=${next}; Path=/; SameSite=Lax; Secure; Max-Age=31536000`;
          window.location.href = next === defaultLocale ? clean : `/${next}${clean === "/" ? "" : clean}`;
        }}
      >
        {locales.map((loc) => <option key={loc} value={loc}>{localeLabels[loc]}</option>)}
      </select>
    </label>
  );
}
