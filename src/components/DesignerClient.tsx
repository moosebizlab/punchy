"use client";
import { useState } from "react";
import { CardPreview } from "./CardPreview";
import type { Locale } from "@/i18n/config";

type CardView = {
  id: string; name: string; slug: string; type: string;
  design: Record<string, string>; rules: Record<string, unknown>;
  texts: Record<string, { headerTitle: string; rewardDescription: string; terms: string }>;
};
type Labels = Record<string, unknown> & { tabs: string[]; types: Record<string, string> };

export function DesignerClient({ locale, csrf, card, brandColor, cardCount, cardLimit, joinUrl, posterUrl, logoUrl, labels }: {
  locale: Locale; csrf: string; card: CardView | null; brandColor: string; logoUrl?: string | null;
  cardCount: number; cardLimit: number; joinUrl: string; posterUrl: string; labels: Labels;
}) {
  const [tab, setTab] = useState(0);
  const [name, setName] = useState(card?.name ?? "");
  const [color, setColor] = useState(card?.design.brandColor ?? brandColor);
  const [background, setBackground] = useState(card?.design.backgroundColor ?? "#1B1B1F");
  const [foreground, setForeground] = useState(card?.design.foregroundColor ?? "#FFFFFF");
  const [labelColor, setLabelColor] = useState(card?.design.labelColor ?? "#FFFFFF");
  const [type, setType] = useState(card?.type ?? "STAMP");
  const [required, setRequired] = useState(Number(card?.rules.stampsRequired ?? 10));
  const [ppv, setPpv] = useState(Number(card?.rules.pointsPerVisit ?? 1));
  const [collectBirthday, setCollectBirthday] = useState(card?.rules.collectBirthday !== false);
  const [collectPhone, setCollectPhone] = useState(card?.rules.collectPhone === true);
  const [textLocale, setTextLocale] = useState<Locale>(locale);
  const [texts, setTexts] = useState(card?.texts ?? {});
  const [message, setMessage] = useState("");
  const t = (key: string) => String(labels[key] ?? key);
  const current = texts[textLocale] ?? texts.en ?? { headerTitle: name, rewardDescription: "", terms: "" };

  async function save() {
    setMessage("");
    const res = await fetch("/api/cards/update", {
      method: "POST", headers: { "content-type": "application/json", "x-csrf-token": csrf },
      body: JSON.stringify({
        cardId: card?.id, name, type, brandColor: color, backgroundColor: background,
        foregroundColor: foreground, labelColor, stampsRequired: required, pointsPerVisit: ppv,
        texts, locale,
      }),
    });
    setMessage(res.ok ? t("saved") : t("error"));
  }

  return (
    <div>
      <h1 style={{ fontSize: "2rem" }}>{t("title")}</h1>
      <p className="muted">{t("sub")} · {cardCount}/{cardLimit === Infinity ? "∞" : cardLimit}</p>
      {!card && <div className="notice">{t("cardLimitReached")}</div>}
      <div className="row" style={{ margin: "20px 0" }}>
        {labels.tabs.map((label, i) => <button key={label} className={`btn ${i === tab ? "btn-primary" : "btn-quiet"}`} style={{ padding: "7px 16px" }} onClick={() => setTab(i)}>{label}</button>)}
      </div>
      <div className="grid-2">
        <div className="surface">
          {tab === 0 && <>
            <div className="field"><label className="label" htmlFor="dname">{t("cardName")}</label><input id="dname" value={name} onChange={(e) => setName(e.target.value)} /></div>
            {([
              ["brandColor", color, setColor], ["backgroundColor", background, setBackground],
              ["foregroundColor", foreground, setForeground], ["labelColor", labelColor, setLabelColor],
            ] as const).map(([key, value, setter]) => (
              <div className="field" key={key}><label className="label" htmlFor={key}>{t(key)}</label><input id={key} type="color" value={value} onChange={(e) => setter(e.target.value)} style={{ width: 70, height: 40 }} /></div>
            ))}
          </>}
          {tab === 1 && <>
            <div className="field"><label className="label" htmlFor="dtype">{t("type")}</label>
              <select id="dtype" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(labels.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            {type === "STAMP" && <div className="field"><label className="label" htmlFor="dreq">{t("stampsRequired")}</label><input id="dreq" type="number" min={2} max={50} value={required} onChange={(e) => setRequired(Number(e.target.value))} /></div>}
            {type === "POINTS" && <div className="field"><label className="label" htmlFor="dppv">{t("pointsPerVisit")}</label><input id="dppv" type="number" min={1} value={ppv} onChange={(e) => setPpv(Number(e.target.value))} /></div>}
            <div className="field"><label className="row" style={{ alignItems: "flex-start", gap: 10 }}><input type="checkbox" checked={collectBirthday} onChange={(e) => setCollectBirthday(e.target.checked)} style={{ marginTop: 4, width: 18 }} /><span>{t("collectBirthday")}</span></label><p className="hint">{t("birthdayHint")}</p></div>
            <div className="field"><label className="row" style={{ alignItems: "flex-start", gap: 10 }}><input type="checkbox" checked={collectPhone} onChange={(e) => setCollectPhone(e.target.checked)} style={{ marginTop: 4, width: 18 }} /><span>{t("collectPhone")}</span></label></div>
          </>}
          {tab === 2 && <>
            <div className="field"><label className="label" htmlFor="tlang">{t("localizedTexts")}</label>
              <select id="tlang" value={textLocale} onChange={(e) => setTextLocale(e.target.value as Locale)}>
                <option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
              </select></div>
            {(["headerTitle", "rewardDescription", "terms"] as const).map((field) => (
              <div className="field" key={field}><label className="label" htmlFor={field}>{t(field)}</label>
                <input id={field} value={current[field]} onChange={(e) => setTexts({ ...texts, [textLocale]: { ...current, [field]: e.target.value } })} /></div>
            ))}
            <p className="hint">{t("fallbackNote")}</p>
          </>}
          {tab === 3 && <>
            <h3>{t("shareTitle")}</h3>
            <div className="field"><label className="label" htmlFor="join">{t("shareLink")}</label><input id="join" readOnly value={joinUrl} /></div>
            <div className="row">
              <button className="btn btn-quiet" onClick={() => { void navigator.clipboard?.writeText(joinUrl); setMessage(t("copied")); }}>{t("copyLink")}</button>
              <a className="btn btn-primary" href={posterUrl}>{t("downloadPoster")}</a>
            </div>
            <p className="hint" style={{ marginTop: 10 }}>{t("qrPoster")}</p>
          </>}
          {message && <div className="notice" style={{ marginTop: 14 }}>{message}</div>}
          <button className="btn btn-primary" style={{ marginTop: 18 }} onClick={() => void save()} disabled={!card}>{t("save")}</button>
        </div>
        <div>
          <h3>{t("preview")}</h3>
          <CardPreview businessName={name} cardName={name} brandColor={color} stamps={3} required={required} rewardText={current.rewardDescription} locale={textLocale} logoUrl={card?.design.logoUrl ?? logoUrl} />
        </div>
      </div>
    </div>
  );
}