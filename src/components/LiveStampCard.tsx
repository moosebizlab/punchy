"use client";
import { useState } from "react";

/** The live thing: a stamp card visitors can actually tap. Plain fallback without script. */
export function LiveStampCard({
  businessName, cardName, rewardText, tapLabel, readyLabel, size = 10,
}: {
  businessName: string; cardName: string; rewardText: string;
  tapLabel: string; readyLabel: string; size?: number;
}) {
  const [stamps, setStamps] = useState(3);
  const ready = stamps >= size;
  return (
    <div className="preview-card" style={{ maxWidth: "100%", boxShadow: "none", border: "2px solid var(--pink-soft)" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <span className="brand">{businessName}</span>
        <span className="tag">{cardName}</span>
      </div>
      <p className="reward" style={{ marginTop: 12 }}>{rewardText}</p>
      <div className="marks" aria-label={`${stamps}/${size}`}>
        {Array.from({ length: size }, (_, i) => (
          <button
            key={i}
            type="button"
            className={`mark${i < stamps ? " on" : ""}`}
            aria-label={`${i < stamps ? readyLabel : tapLabel} ${i + 1}`}
            onClick={() => setStamps((s) => (s >= size ? 0 : Math.min(size, i + 1)))}
            style={{ cursor: "pointer", color: "var(--surface)", fontSize: "1.1rem", lineHeight: 1 }}
          >{i < stamps ? "✦" : ""}</button>
        ))}
      </div>
      <p className="foot">{ready ? readyLabel : tapLabel} · {stamps}/{size}</p>
    </div>
  );
}
