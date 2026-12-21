"use client";
import { useState } from "react";

export function PinReset({ label }: { label: string }) {
  const [pin, setPin] = useState("");
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <button className="btn btn-quiet" disabled={busy} onClick={async () => {
        setBusy(true);
        const csrf = document.cookie.match(/punchy_csrf=([^;]+)/)?.[1] ?? "";
        const res = await fetch("/api/settings/pin", {
          method: "POST",
          headers: { "content-type": "application/json", "x-csrf-token": decodeURIComponent(csrf) },
        });
        const data = await res.json() as { pin?: string };
        setPin(data.pin ?? "");
        setBusy(false);
      }}>{label}</button>
      {pin && <p className="notice notice-ok small" role="status">PIN: <strong>{pin}</strong></p>}
    </div>
  );
}
