"use client";
import { useEffect, useState } from "react";

type Location = { id: string; name: string; address: string | null; latitude: number | null; longitude: number | null; geofenceRadiusM: number };
type Labels = Record<string, string>;

function csrf() { return document.cookie.match(/(?:^|;\s*)punchy_csrf=([^;]+)/)?.[1] ?? ""; }

export function LocationsClient({ labels }: { labels: Labels }) {
  const [rows, setRows] = useState<Location[]>([]);
  const [message, setMessage] = useState("");
  const [form, setForm] = useState({ name: "", address: "", latitude: "", longitude: "", geofenceRadiusM: "200" });

  async function load() {
    const res = await fetch("/api/locations");
    const data = await res.json() as { locations?: Location[] };
    setRows(data.locations ?? []);
  }
  useEffect(() => { void load(); }, []);

  async function save(id?: string) {
    const body = {
      name: form.name, address: form.address || undefined,
      latitude: form.latitude ? Number(form.latitude) : null,
      longitude: form.longitude ? Number(form.longitude) : null,
      geofenceRadiusM: Number(form.geofenceRadiusM),
    };
    const res = await fetch(id ? `/api/locations/${id}` : "/api/locations", {
      method: id ? "PATCH" : "POST",
      headers: { "content-type": "application/json", "x-csrf-token": decodeURIComponent(csrf()) },
      body: JSON.stringify(body),
    });
    setMessage(res.ok ? labels.saved : labels.error);
    if (res.ok) { setForm({ name: "", address: "", latitude: "", longitude: "", geofenceRadiusM: "200" }); await load(); }
  }
  async function remove(id: string) {
    const res = await fetch(`/api/locations/${id}`, { method: "DELETE", headers: { "x-csrf-token": decodeURIComponent(csrf()) } });
    if (res.ok) await load();
  }
  return (
    <div>
      <h1 style={{ fontSize: "2rem" }}>{labels.title}</h1>
      <p className="muted">{labels.sub}</p>
      {rows.length === 0 && <p className="muted">{labels.empty}</p>}
      {rows.map((l) => (
        <div className="panel" key={l.id} style={{ marginTop: 16 }}>
          <div className="row" style={{ justifyContent: "space-between" }}>
            <strong>{l.name}</strong>
            <button className="btn btn-quiet" onClick={() => void remove(l.id)}>{labels.delete}</button>
          </div>
          <p className="small muted">{l.address} {l.latitude != null && l.longitude != null ? `· ${l.latitude.toFixed(5)}, ${l.longitude.toFixed(5)} · ${l.geofenceRadiusM} m` : ""}</p>
        </div>
      ))}
      <div className="surface" style={{ marginTop: 24 }}>
        <h3>{labels.add}</h3>
        {(["name", "address", "latitude", "longitude", "geofenceRadiusM"] as const).map((key) => (
          <div className="field" key={key}>
            <label className="label" htmlFor={`loc-${key}`}>{labels[key] ?? key}</label>
            <input id={`loc-${key}`} type={key === "geofenceRadiusM" || key === "latitude" || key === "longitude" ? "number" : "text"}
              value={form[key]} onChange={(e) => setForm({ ...form, [key]: e.target.value })} />
          </div>
        ))}
        <p className="hint">{labels.radiusHint} {labels.coordsHint}</p>
        <button className="btn btn-primary" onClick={() => void save()} disabled={!form.name}>{labels.add}</button>
        {message && <div className="notice" style={{ marginTop: 12 }} role="status">{message}</div>}
      </div>
    </div>
  );
}
