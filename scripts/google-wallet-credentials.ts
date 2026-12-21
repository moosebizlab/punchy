/**
 * Configure Google Wallet credentials from a SERVICE ACCOUNT JSON key.
 *   npm run wallet:credentials -- /path/to/service-account.json <issuerId> [envFile]
 * Writes to .env.local (or the given env file). Never prints secrets.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [keyPath, issuerId, envTarget = ".env.local"] = process.argv.slice(2);
if (!keyPath) {
  console.error("Usage: npm run wallet:credentials -- <service-account.json> <issuerId> [envFile]");
  console.error("The OAuth *installed app* client_secret_*.json is NOT a service account key.");
  process.exit(1);
}
const key = JSON.parse(readFileSync(keyPath, "utf8")) as { client_email?: string; private_key?: string; project_id?: string };
if (!key.client_email || !key.private_key) {
  console.error("This file has no client_email/private_key — it is an OAuth client, not a service account.");
  process.exit(1);
}
const lines: Record<string, string> = {
  GOOGLE_SERVICE_ACCOUNT_EMAIL: key.client_email,
  GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64: Buffer.from(key.private_key).toString("base64"),
};
if (issuerId) lines.GOOGLE_WALLET_ISSUER_ID = issuerId;
const existing = existsSync(envTarget) ? readFileSync(envTarget, "utf8") : "";
const kept = existing.split("\n").filter((l) => !Object.keys(lines).some((k) => l.startsWith(`${k}=`)));
const out = [...kept.filter((l) => l.trim() !== ""), ...Object.entries(lines).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n";
writeFileSync(envTarget, out, { mode: 0o600 });
console.log(`Wrote ${Object.keys(lines).join(", ")} to ${envTarget} (0600). Project: ${key.project_id ?? "unknown"}`);
console.log("Set WALLETS_MODE=live and restart the punchy container when ready.");
