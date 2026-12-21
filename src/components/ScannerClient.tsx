"use client";
import { useEffect, useRef, useState } from "react";
import jsQR from "jsqr";
import { normalizeScannedCode } from "@/lib/scan-code";
import type { Locale } from "@/i18n/config";

type Labels = {
  title: string; loginTitle: string; pin: string; loginSubmit: string; loginError: string;
  cameraTitle: string; cameraEnable: string; cameraManual: string; manualPlaceholder: string; scanError: string;
  actions: Record<string, string>; state: Record<string, string>; messages: Record<string, string>;
  logout: string; installHint: string; validation: string;
  cameraReady?: string; cameraDenied?: string; scanning?: string; codeLabel?: string; businessLabel?: string;
  locationLabel?: string; noLocation?: string;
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
  const [locations, setLocations] = useState<{ id: string; name: string }[]>([]);
  const [locationId, setLocationId] = useState("");
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    if (!signedIn) return;
    fetch("/api/locations").then((r) => r.json()).then((d: { locations?: { id: string; name: string }[] }) => setLocations(d.locations ?? [])).catch(() => {});
  }, [signedIn]);

  useEffect(() => {
    if (!camera) return;
    let cancelled = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    (async () => {
      let stream: MediaStream | null = null;
      try {
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: "environment" } });
        } catch {
          stream = await navigator.mediaDevices.getUserMedia({ video: true });
        }
      } catch {
        setMessage(labels.cameraDenied ?? labels.scanError);
        setCamera(false);
        return;
      }
      if (cancelled) { stream.getTracks().forEach((t) => t.stop()); return; }
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => {});
      }
      setMessage(labels.scanning ?? labels.cameraReady ?? "");

      const Detector = (window as unknown as {
        BarcodeDetector?: new (o: { formats: string[] }) => { detect: (v: HTMLVideoElement) => Promise<{ rawValue: string }[]> };
      }).BarcodeDetector;
      const nativeDetector = Detector ? new Detector({ formats: ["qr_code", "code_128", "pdf417"] }) : null;

      const accept = (raw: string) => {
        const code = normalizeScannedCode(raw);
        if (!code) return;
        setSerial(code);
        setCamera(false);
        setMessage("");
      };

      // jsQR fallback works in Firefox, Safari and Chromium builds without BarcodeDetector.
      timer = setInterval(async () => {
        const video = videoRef.current;
        if (!video || video.readyState < 2) return;
        if (nativeDetector) {
          try {
            const codes = await nativeDetector.detect(video);
            if (codes[0]?.rawValue) { accept(codes[0].rawValue); return; }
          } catch { /* no code in this frame */ }
        }
        const canvas = canvasRef.current ?? document.createElement("canvas");
        canvasRef.current = canvas;
        const w = Math.min(video.videoWidth || 640, 1280);
        const h = Math.round(w * (video.videoHeight || 480) / (video.videoWidth || 640));
        canvas.width = w; canvas.height = h;
        const ctx = canvas.getContext("2d", { willReadFrequently: true });
        if (!ctx) return;
        ctx.drawImage(video, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h);
        const result = jsQR(data.data, w, h, { inversionAttempts: "dontInvert" });
        if (result?.data) accept(result.data);
      }, 300);
    })();
    return () => {
      cancelled = true;
      if (timer) clearInterval(timer);
      streamRef.current?.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    };
  }, [camera, labels.cameraDenied, labels.scanError, labels.scanning, labels.cameraReady]);

  async function login() {
    setLoginError("");
    const res = await fetch("/api/staff/login", {
      method: "POST", headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
      body: JSON.stringify({ businessSlug: slug.trim(), pin }),
    });
    if (res.ok) setSignedIn(true); else setLoginError(labels.loginError);
  }

  async function act(action: string) {
    const code = normalizeScannedCode(serial);
    if (!code) { setMessage(labels.codeLabel ?? labels.cameraManual); return; }
    setBusy(true); setMessage("");
    const res = await fetch("/api/scan", {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": await csrf() },
      body: JSON.stringify({ serialNumber: code, action, idempotencyKey: crypto.randomUUID(), locale, locationId: locationId || null }),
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
        <div className="field"><label className="label" htmlFor="slug">{labels.businessLabel}</label><input id="slug" value={slug} onChange={(e) => setSlug(e.target.value)} placeholder="demo-cafe" /></div>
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
            <label className="label" htmlFor="code">{labels.codeLabel ?? labels.cameraManual}</label>
            <input id="code" value={serial} onChange={(e) => setSerial(e.target.value)} placeholder={labels.manualPlaceholder} />
          </div>
          {locations.length > 0 && <div className="field"><label className="label" htmlFor="scan-location">{labels.locationLabel}</label>
            <select id="scan-location" value={locationId} onChange={(e) => setLocationId(e.target.value)}>
              <option value="">{labels.noLocation}</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>}
          <div className="row">
            {["STAMP", "POINTS", "REDEEM", "VOID"].map((a) => (
              <button key={a} className={`btn ${a === "VOID" ? "btn-quiet" : "btn-primary"}`} disabled={busy} onClick={() => void act(a)}>{labels.actions[a]}</button>
            ))}
          </div>
          {message && <div className="notice" style={{ marginTop: 16 }} role="status">{message}</div>}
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
