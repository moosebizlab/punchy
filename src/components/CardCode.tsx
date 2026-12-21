"use client";
import { useState } from "react";

export function CardCode({ code, label, copyLabel, hint }: { code: string; label: string; copyLabel: string; hint: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="panel" style={{ marginTop: 18 }}>
      <p className="label">{label}</p>
      <code className="card-code" style={{ fontSize: "0.9rem" }}>{code}</code>
      <div className="row copy-code">
        <button className="btn btn-quiet" style={{ padding: "8px 16px" }} onClick={() => {
          void navigator.clipboard?.writeText(code);
          setCopied(true);
        }}>{copyLabel}</button>
        {copied && <span className="small" role="status">{copyLabel}</span>}
      </div>
      <p className="hint" style={{ marginTop: 8 }}>{hint}</p>
    </div>
  );
}
