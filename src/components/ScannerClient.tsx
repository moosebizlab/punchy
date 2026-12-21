"use client";
import { useEffect, useRef, useState } from "react";
import type { Locale } from "@/i18n/config";

type Labels = {
  title: string; loginTitle: string; pin: string; loginSubmit: string; loginError: string;
  cameraTitle: string; cameraEnable: string; cameraManual: string; manualPlaceholder: string; scanError: string;
  actions: Record<string, string>; state: Record<string, string>; messages: Record<string, string>;
  logout: string; installHint: string; validation: string;
};

async function csrf(): Promise<string> {
  const match = document.cookie.match(/(?:^|;\s*)punchy_csrf=([^;]+)/);
  return match ? decodeURIComponent(match[1]) : "";
}

export function ScannerClient({ authenticated, locale, labels }: { authenticated: boolean; locale: Locale; labels: Labels }) {
  const [signedIn, setSignedIn] = useState(authenticated);
  const [slug, setSlug] = useState("");
  const [pin, setPin] = useState("");
  const [loginError, setLoginError] = useState("");
  const [serial, setSerial] = useState("");
  const [message, setMessage] = useState("");
  const [state, setState] = useState<{ stamps: number; points: number } | null>(null);
  const [camera, setCamera] = useState(false);
  const [busy, setBusy] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!camera) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
        streamRef.current = stream;
        if (videoRef.current) { videoRef.current.srcObject = stream; await videoRef.current.play().catch(() => {}); }
        const Detector = (window as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> } }).BarcodeDetector;
        if (Detector) {
          const detector = new Detector({ formats: ["qr_code", "code_128", "pdf417"] });
          timer = setInterval(async () => {
            if (!videoRef.current) return;
            try {
              const codes = await detector.detect(videoRef.current);
              if (codes[0]?.rawValue) { setSerial(codes[0].rawValue); setCamera(false); }
            } catch { /* no code in frame */ }
          }, 400);
        } else setMessage(labels.cameraManual);
      } catch { setMessage(labels.scanError); setCamera(false); }
    })();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [camera, labels.cameraManual, labels.scanError]);

  async function login() {
    setLoginError("");
    const res = await fetch("/api/staff/login", {
      method: "POST", headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
      body: JSON.stringify({ businessSlug: slug, pin }),
    });
    if (res.ok) setSignedIn(true); else setLoginError(labels.loginError);
  }

  async function act(action: string) {
    const code = serial.trim();
    if (!code) { setMessage(labels.cameraManual); return; }
    setBusy(true); setMessage("");
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
      body: JSON.stringify({ serialNumber: code, action, idempotencyKey: crypto.randomUUID(), locale }),
    });
    const data = await res.json() as { error?: string; messageKey?: string; state?: { stamps: number; points: number } };
    setMessage(labels.messages[data.messageKey ?? (res.ok ? "success" : "error")] ?? labels.messages.error);
    if (data.state) setState(data.state);
    setBusy(false);
  }

  if (!signedIn) return (
    <div className="container" style={{ maxWidth: 420, padding: "48px 0" }}>
      <div className="surface">
        <h1 style={{ fontSize: "1.8rem" }}>{labels.loginTitle}</h1>
        <div className="field"><label className="label" htmlFor="slug">Business</label><input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="demo-cafe" /></div>
        <div className="field"><label className="label" htmlFor="pin">{labels.pin}</label><input id="pin" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} /></div>
        {loginError && <div className="notice notice-warn">{loginError}</div>}
        <button className="btn btn-primary" onClick={() => void login()}>{labels.loginSubmit}</button>
        <p className="hint" style={{ marginTop: 14 }}>{labels.installHint}</p>
      </div>
    </div>
  );

  return (
    <div className="container" style={{ padding: "32px 0" }}>
      <div className="row" style={{ justifyContent: "space-between" }}>
        <h1 style={{ fontSize: "1.9rem" }}>{labels.title}</h1>
        <button className="btn btn-quiet" onClick={async () => { await fetch("/api/staff/logout", { method: "POST" }); setSignedIn(false); }}>{labels.logout}</button>
      </div>
      <div className="grid-2" style={{ marginTop: 20 }}>
        <div>
          {camera
            ? <div className="scanner-view"><video ref={videoRef} muted playsInline style={{ width: "100%", height: "100%", objectFit: "cover", borderRadius: "var(--radius)" }} /></div>
            : <button className="btn btn-ghost" onClick={() => setCamera(true)}>{labels.cameraEnable}</button>}
          <div className="field" style={{ marginTop: 18 }}>
            <label className="label" htmlFor="code">{labels.cameraManual}</label>
            <input id="code" value={serial} onChange={(e) => setSerial(e.target.value)} placeholder={labels.manualPlaceholder} />
          </div>
          <div className="row">
            {["STAMP", "POINTS", "REDEEM", "VOID"].map((a) => (
              <button key={a} className={`btn ${a === "VOID" ? "btn-quiet" : "btn-primary"}`} disabled={busy} onClick={() => void act(a)}>{labels.actions[a]}</button>
            ))}
          </div>
          {message && <div className="notice" style={{ marginTop: 16 }}>{message}</div>}
          <p className="hint" style={{ marginTop: 14 }}>{labels.installHint}</p>
        </div>
        <div className="panel">
          <h3>{labels.cameraTitle}</h3>
          {state && <>
            <p>{labels.state.stamps}: <strong>{state.stamps}</strong></p>
            <p>{labels.state.points}: <strong>{state.points}</strong></p>
          </>}
          {!state && <p className="muted small">{labels.manualPlaceholder}</p>}
        </div>
      </div>
    </div>
  );
}
