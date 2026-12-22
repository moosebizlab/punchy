"use client";
import { useEffect, useState } from "react";
import { locales } from "@/i18n/config";

type Automation = { id: string; type: string; enabled: boolean; delayDays: number; localizedBodies: Record<string, string>; lastRunAt: string | null };
type Labels = Record<string, string>;
const TYPES = ["BIRTHDAY", "WIN_BACK", "NEAR_REWARD"] as const;

function csrf() { return decodeURIComponent(document.cookie.match(/(?:^|;\s*)punchy_csrf=([^;]+)/)?.[1] ?? ""); }
const titleKey: Record<string, string> = { BIRTHDAY: "birthday", WIN_BACK: "winback", NEAR_REWARD: "nearReward" };

export function AutomationsClient({ labels, initial }: { labels: Labels; initial: Automation[] }) {
  const [rows, setRows] = useState<Automation[]>(initial);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState<Record<string, { enabled: boolean; delayDays: number; en: string; fr: string; es: string }>>({});

  useEffect(() => {
    const f: typeof form = {};
    for (const type of TYPES) {
      const a = rows.find((r) => r.type === type);
      const b = a?.localizedBodies ?? {};
      f[type] = { enabled: a?.enabled ?? false, delayDays: a?.delayDays ?? 30, en: b.en ?? "", fr: b.fr ?? "", es: b.es ?? "" };
    }
    setForm(f);
  }, [rows]);

  async function save(type: string) {
    const f = form[type];
    const res = await fetch("/api/automations", {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": csrf() },
      body: JSON.stringify({ type, enabled: f.enabled, delayDays: f.delayDays, bodies: { en: f.en, fr: f.fr, es: f.es } }),
    });
    setMessage(res.ok ? labels.saved : (res.status === 403 ? labels.upgrade : labels.error));
    if (res.ok) {
      const data = await res.json() as { automation: Automation };
      setRows((r) => [...r.filter((x) => x.type !== type), data.automation]);
    }
  }
  return (
    <div>
      <h1 style={{ fontSize: "2rem" }}>{labels.title}</h1>
      <p className="muted">{labels.sub}</p>
      <p className="hint">{labels.note}</p>
      {TYPES.map((type) => {
        const f = form[type]; if (!f) return null;
        return <div className="panel" key={type} style={{ marginTop: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{labels[titleKey[type]]}</strong>
            <label className="row" style={{ gap: 8 }}><input type="checkbox" checked={f.enabled} onChange={(e) => setForm({ ...form, [type]: { ...f, enabled: e.target.checked } })} />{labels.enabled}</label>
          </div>
          <p className="small muted">{labels[titleKey[type] + "Hint"]}</p>
          <div className="grid-3">
            {locales.map((k) => (
              <div className="field" key={k}><label className="label" htmlFor={`${type}-${k}`}>{labels[`body${k[0].toUpperCase() + k.slice(1)}`]}</label>
                <textarea id={`${type}-${k}`} rows={2} value={f[k]} onChange={(e) => setForm({ ...form, [type]: { ...f, [k]: e.target.value } })} /></div>
            ))}
          </div>
          {type === "WIN_BACK" && <div className="field"><label className="label" htmlFor={`${type}-days`}>{labels.delayDays}</label>
            <input id={`${type}-days`} type="number" min={1} max={365} value={f.delayDays} onChange={(e) => setForm({ ...form, [type]: { ...f, delayDays: Number(e.target.value) } })} /></div>}
          <button className="btn btn-primary" onClick={() => void save(type)}>{labels.save}</button>
        </div>;
      })}
      {message && <div className="notice" style={{ marginTop: 12 }} role="status">{message}</div>}
    </div>
  );
}
