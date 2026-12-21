import type { Locale } from "@/i18n/config";

export function CardPreview({
  businessName, cardName, brandColor = "#FF3D7F", stamps = 0, required = 10,
  rewardText = "", locale = "en",
}: {
  businessName: string; cardName: string; brandColor?: string; stamps?: number;
  required?: number; rewardText?: string; locale?: Locale;
}) {
  const marks = Array.from({ length: Math.min(required, 15) }, (_, i) => i < stamps);
  return (
    <div className="preview-card" style={{ background: "var(--ink)", borderTop: `6px solid ${brandColor}` }} lang={locale}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="brand">{businessName}</span>
        <span className="tag" style={{ background: brandColor, color: "var(--surface)" }}>{cardName}</span>
      </div>
      <p className="reward" style={{ marginTop: 14 }}>{rewardText}</p>
      <div className="marks" aria-label={`${stamps}/${required}`}>
        {marks.map((on, i) => <span key={i} className={`mark${on ? " on" : ""}`} style={on ? { background: brandColor, borderColor: brandColor } : undefined}>{on ? "✦" : ""}</span>)}
      </div>
      <p className="foot">{stamps}/{required} · Punchy</p>
    </div>
  );
}
