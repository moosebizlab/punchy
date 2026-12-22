import type { Locale } from "@/i18n/config";
import { StampIcon, type StampIconId } from "@/components/StampIcon";

export function CardPreview({
  businessName, cardName, brandColor = "#00C2FF", stamps = 0, required = 10,
  rewardText = "", locale = "es", logoUrl, qrSrc, code, codeLabel, stampIcon = "star",
}: {
  businessName: string; cardName: string; brandColor?: string; stamps?: number;
  required?: number; rewardText?: string; locale?: Locale;
  logoUrl?: string | null; qrSrc?: string; code?: string; codeLabel?: string;
  stampIcon?: StampIconId;
}) {
  const marks = Array.from({ length: Math.min(required, 15) }, (_, i) => i < stamps);
  return (
    <div className="preview-card" style={{ background: "var(--surface-2)", borderTop: `6px solid ${brandColor}` }} lang={locale}>
      <div className="row" style={{ justifyContent: "space-between", alignItems: "flex-start" }}>
        <div className="row" style={{ gap: 10 }}>
          {logoUrl && <img src={logoUrl} alt="" className="card-logo" width={36} height={36} />}
          <span className="brand">{businessName}</span>
        </div>
        <span className="tag" style={{ background: brandColor, color: "var(--bg)" }}>{cardName}</span>
      </div>
      {rewardText && <p className="reward" style={{ marginTop: 14 }}>{rewardText}</p>}
      <div className="marks" aria-label={`${stamps}/${required}`}>
        {marks.map((on, i) => <span key={i} className={`mark${on ? " on" : ""}`} style={on ? { background: brandColor, borderColor: brandColor } : undefined}>{on ? <StampIcon id={stampIcon} size={20} /> : ""}</span>)}
      </div>
      {qrSrc && (
        <div className="card-qr">
          <img src={qrSrc} alt={codeLabel ?? "QR code"} width={92} height={92} />
          <div className="card-qr-text">
            {codeLabel && <span className="small">{codeLabel}</span>}
            {code && <code className="card-code">{code}</code>}
            <span className="foot">{stamps}/{required}</span>
          </div>
        </div>
      )}
      {!qrSrc && <p className="foot">{stamps}/{required} · Punchy</p>}
    </div>
  );
}
