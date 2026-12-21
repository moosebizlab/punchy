"use client";
import { useState } from "react";
import { CardPreview } from "./CardPreview";
import type { Locale } from "@/i18n/config";

type Labels = {
  title: string; sub: string; steps: string[]; businessName: string; logo: string; logoHint: string;
  brandColor: string; rewardRule: string; defaultLanguage: string; livePreview: string;
  finish: string; next: string; skip: string;
  types: Record<string, string>; stampsRequired: string; pointsPerVisit: string;
  rewardDescription: string; terms: string; reward: string; save: string; loading: string; error: string;
};

export function OnboardingWizard({ locale, csrf, labels }: { locale: Locale; csrf: string; labels: Labels }) {
  const [step, setStep] = useState(0);
  const [businessName, setBusinessName] = useState("My Business");
  const [cardName, setCardName] = useState("Loyalty card");
  const [brandColor, setBrandColor] = useState("#FF3D7F");
  const [type, setType] = useState("STAMP");
  const [stampsRequired, setStampsRequired] = useState(10);
  const [pointsPerVisit, setPointsPerVisit] = useState(1);
  const [rewardDescription, setRewardDescription] = useState("");
  const [terms, setTerms] = useState("");
  const [defaultLanguage, setDefaultLanguage] = useState<Locale>(locale);
  const [logoUrl, setLogoUrl] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function uploadLogo(file: File) {
    const body = new FormData();
    body.append("csrf", csrf);
    body.append("logo", file);
    const res = await fetch("/api/upload/logo", { method: "POST", body });
    if (res.ok) setLogoUrl((await res.json()).url as string);
  }

  async function finish() {
    setBusy(true); setError("");
    const res = await fetch("/api/onboarding/complete", {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": csrf },
      body: JSON.stringify({
        businessName, cardName, brandColor, type, stampsRequired, pointsPerVisit,
        rewardDescription, terms, defaultLanguage, logoUrl, locale,
      }),
    });
    if (!res.ok) { setError(labels.error); setBusy(false); return; }
    const { redirectTo } = await res.json();
    window.location.href = redirectTo;
  }

  return (
    <div className="container" style={{ padding: "40px 0" }}>
      <h1 style={{ fontSize: "2.2rem" }}>{labels.title}</h1>
      <p className="muted">{labels.sub}</p>
      <div className="row" style={{ margin: "22px 0" }}>
        {labels.steps.map((name, i) => <span key={name} className={`tag${i === step ? "" : " muted"}`} style={i === step ? undefined : { background: "var(--line)" }}>{i + 1}. {name}</span>)}
      </div>
      <div className="grid-2">
        <div className="surface">
          {step === 0 && <>
            <div className="field"><label className="label" htmlFor="biz">{labels.businessName}</label><input id="biz" value={businessName} onChange={(e) => setBusinessName(e.target.value)} /></div>
            <div className="field"><label className="label" htmlFor="logo">{labels.logo}</label><input id="logo" type="file" accept="image/png,image/jpeg,image/webp" onChange={(e) => { const f = e.target.files?.[0]; if (f) void uploadLogo(f); }} /><span className="hint">{labels.logoHint}</span></div>
          </>}
          {step === 1 && <>
            <div className="field"><label className="label" htmlFor="cname">{labels.steps[1]}</label><input id="cname" value={cardName} onChange={(e) => setCardName(e.target.value)} /></div>
            <div className="field"><label className="label" htmlFor="color">{labels.brandColor}</label><input id="color" type="color" value={brandColor} onChange={(e) => setBrandColor(e.target.value)} style={{ width: 70, height: 44 }} /></div>
          </>}
          {step === 2 && <>
            <div className="field"><label className="label" htmlFor="type">{labels.rewardRule}</label>
              <select id="type" value={type} onChange={(e) => setType(e.target.value)}>{Object.entries(labels.types).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></div>
            {type === "STAMP" && <div className="field"><label className="label" htmlFor="stamps">{labels.stampsRequired}</label><input id="stamps" type="number" min={2} max={50} value={stampsRequired} onChange={(e) => setStampsRequired(Number(e.target.value))} /></div>}
            {type === "POINTS" && <div className="field"><label className="label" htmlFor="ppv">{labels.pointsPerVisit}</label><input id="ppv" type="number" min={1} max={100} value={pointsPerVisit} onChange={(e) => setPointsPerVisit(Number(e.target.value))} /></div>}
            <div className="field"><label className="label" htmlFor="reward">{labels.rewardDescription}</label><input id="reward" value={rewardDescription} onChange={(e) => setRewardDescription(e.target.value)} /></div>
            <div className="field"><label className="label" htmlFor="terms">{labels.terms}</label><textarea id="terms" value={terms} onChange={(e) => setTerms(e.target.value)} /></div>
          </>}
          {step === 3 && <div className="field"><label className="label" htmlFor="lang">{labels.defaultLanguage}</label>
            <select id="lang" value={defaultLanguage} onChange={(e) => setDefaultLanguage(e.target.value as Locale)}>
              <option value="en">English</option><option value="fr">Français</option><option value="es">Español</option>
            </select></div>}
          {error && <div className="notice notice-warn">{error}</div>}
          <div className="row" style={{ marginTop: 18 }}>
            {step > 0 && <button className="btn btn-quiet" onClick={() => setStep(step - 1)}>←</button>}
            {step < 3
              ? <button className="btn btn-primary" onClick={() => setStep(step + 1)}>{labels.next}</button>
              : <button className="btn btn-primary" disabled={busy} onClick={() => void finish()}>{busy ? labels.loading : labels.finish}</button>}
          </div>
        </div>
        <div>
          <h3>{labels.livePreview}</h3>
          <CardPreview businessName={businessName} cardName={cardName} brandColor={brandColor} stamps={type === "STAMP" ? 3 : 0} required={stampsRequired} rewardText={rewardDescription || labels.reward} locale={defaultLanguage} logoUrl={logoUrl} />
          {logoUrl && <p className="small muted">{logoUrl}</p>}
        </div>
      </div>
    </div>
  );
}
