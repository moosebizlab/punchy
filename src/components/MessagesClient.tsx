"use client";
import { useEffect, useState } from "react";
import { locales } from "@/i18n/config";

type Location = { id: string; name: string };
type Message = { id: string; subject: string; channel: string; status: string; sentAt: string | null; sentCount: number; location: { name: string } | null };
type Labels = Record<string, string>;

function csrf() { return decodeURIComponent(document.cookie.match(/(?:^|;\s*)punchy_csrf=([^;]+)/)?.[1] ?? ""); }

export function MessagesClient({ labels, locations, audience, cap }: {
  labels: Labels; locations: Location[]; audience: number; cap: number;
}) {
  const [history, setHistory] = useState<Message[]>([]);
  const [message, setMessage] = useState("");
  const [busy, setBusy] = useState(false);
  const [form, setForm] = useState({ subject: "", en: "", fr: "", es: "", channel: "PUSH", locationId: "", radiusM: "", segment: "ALL" });

  async function load() {
    const res = await fetch("/api/messages");
    const data = await res.json() as { messages?: Message[] };
    setHistory(data.messages ?? []);
  }
  useEffect(() => { void load(); }, []);

  async function send() {
    setBusy(true); setMessage("");
    const res = await fetch("/api/messages", {
      method: "POST",
      headers: { "content-type": "application/json", "x-csrf-token": csrf() },
      body: JSON.stringify({
        subject: form.subject, bodies: { en: form.en, fr: form.fr, es: form.es },
        channel: form.channel, locationId: form.locationId || null, segment: form.segment,
        radiusM: form.radiusM ? Number(form.radiusM) : null,
      }),
    });
    const data = await res.json() as { sent?: number; error?: string; cap?: string };
    setMessage(res.ok ? labels.sent.replace("{count}", String(data.sent ?? 0)) : (data.error === "MESSAGE_LIMIT" || data.error === "UPGRADE_REQUIRED" ? labels.upgrade : labels.savedDraft + " " + data.error));
    setBusy(false);
    if (res.ok) await load();
  }
  return (
    <div>
      <h1 style={{ fontSize: "2rem" }}>{labels.title}</h1>
      <p className="muted">{labels.sub}</p>
      <p className="small">{labels.audience}: <strong>{audience}</strong> · {cap === Infinity || cap > 100000 ? labels.noLimit : labels.limitNote.replace("{count}", String(cap))}</p>
      <div className="surface" style={{ marginTop: 20 }}>
        <div className="field"><label className="label" htmlFor="m-subject">{labels.subject}</label><input id="m-subject" value={form.subject} onChange={(e) => setForm({ ...form, subject: e.target.value })} /></div>
        <h3>{labels.bodies}</h3>
        {locales.map((k) => (
          <div className="field" key={k}><label className="label" htmlFor={`m-${k}`}>{labels[`body${k[0].toUpperCase() + k.slice(1)}`]}</label>
            <textarea id={`m-${k}`} rows={2} value={form[k]} onChange={(e) => setForm({ ...form, [k]: e.target.value })} /></div>
        ))}
        <div className="field"><label className="label" htmlFor="m-channel">{labels.channel}</label>
          <select id="m-channel" value={form.channel} onChange={(e) => setForm({ ...form, channel: e.target.value })}>
            <option value="PUSH">{labels.channelPush}</option><option value="EMAIL">{labels.channelEmail}</option>
          </select></div>
        <div className="field"><label className="label" htmlFor="m-segment">{labels.segment}</label>
          <select id="m-segment" value={form.segment} onChange={(e) => setForm({ ...form, segment: e.target.value })}>
            <option value="ALL">{labels.segmentAll}</option><option value="NEAR_REWARD">{labels.segmentNear}</option><option value="WIN_BACK">{labels.segmentWinback}</option>
          </select></div>
        <div className="grid-2">
          <div className="field"><label className="label" htmlFor="m-loc">{labels.location}</label>
            <select id="m-loc" value={form.locationId} onChange={(e) => setForm({ ...form, locationId: e.target.value })}>
              <option value="">{labels.anyLocation}</option>{locations.map((l) => <option key={l.id} value={l.id}>{l.name}</option>)}
            </select></div>
          <div className="field"><label className="label" htmlFor="m-radius">{labels.radius}</label><input id="m-radius" type="number" value={form.radiusM} onChange={(e) => setForm({ ...form, radiusM: e.target.value })} /></div>
        </div>
        <p className="hint">{labels.consentNote} {labels.proximityNote}</p>
        <button className="btn btn-primary" onClick={() => void send()} disabled={busy || !form.subject}>{labels.send}</button>
        {message && <div className="notice" style={{ marginTop: 12 }} role="status">{message}</div>}
      </div>
      <h3 style={{ marginTop: 28 }}>{labels.history}</h3>
      {history.length === 0 ? <p className="muted">{labels.empty}</p> : (
        <div className="scroll-x panel"><table>
          <thead><tr><th>{labels.subject}</th><th>{labels.channel}</th><th>{labels.status}</th><th>{labels.sentCount}</th><th>{labels.date}</th></tr></thead>
          <tbody>{history.map((m) => <tr key={m.id}><td>{m.subject}</td><td>{m.channel}</td><td>{m.status}</td><td>{m.sentCount}</td><td>{m.sentAt ? new Date(m.sentAt).toLocaleDateString() : "—"}</td></tr>)}</tbody>
        </table></div>
      )}
    </div>
  );
}
