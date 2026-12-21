/**
 * Configure Google Wallet credentials for either auth mode:
 *   npm run wallet:credentials -- <credentials.json> <issuerId> [envFile] [serviceAccountEmail]
 *
 *  - service_account JSON (client_email + private_key) -> GOOGLE_WALLET_AUTH=key
 *  - external_account JSON (Workload Identity Federation, keyless) ->
 *    GOOGLE_WALLET_AUTH=impersonated + GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL
 *    (pass the email as the 4th argument)
 *
 * Writes to .env.local (or the given env file), 0600. Never prints secrets.
 */
import { readFileSync, writeFileSync, existsSync } from "node:fs";

const [keyPath, issuerId, envTarget = ".env.local", saEmail] = process.argv.slice(2);
if (!keyPath) {
  console.error("Usage: npm run wallet:credentials -- <credentials.json> <issuerId> [envFile] [serviceAccountEmail]");
  console.error("The OAuth *installed app* client_secret_*.json is NOT a usable Wallet credential.");
  process.exit(1);
}
const raw = readFileSync(keyPath, "utf8");
const key = JSON.parse(raw) as { type?: string; client_email?: string; private_key?: string; project_id?: string; audience?: string };
const lines: Record<string, string> = {};

if (key.type === "external_account" || key.audience) {
  if (!saEmail) {
    console.error("For a Workload Identity Federation (external_account) config, pass the service account email as the 4th argument.");
    process.exit(1);
  }
  lines.GOOGLE_WALLET_AUTH = "impersonated";
  lines.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL = saEmail;
  lines.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64 = Buffer.from(raw).toString("base64");
} else if (key.client_email && key.private_key) {
  lines.GOOGLE_WALLET_AUTH = "key";
  lines.GOOGLE_SERVICE_ACCOUNT_EMAIL = key.client_email;
  lines.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64 = Buffer.from(key.private_key).toString("base64");
} else {
  console.error("Unrecognized credential file: expected a service_account key or an external_account (WIF) config.");
  process.exit(1);
}
if (issuerId) lines.GOOGLE_WALLET_ISSUER_ID = issuerId;
const existing = existsSync(envTarget) ? readFileSync(envTarget, "utf8") : "";
const kept = existing.split("\n").filter((l) => !Object.keys(lines).some((k) => l.startsWith(`${k}=`)));
const out = [...kept.filter((l) => l.trim() !== ""), ...Object.entries(lines).map(([k, v]) => `${k}=${v}`)].join("\n") + "\n";
writeFileSync(envTarget, out, { mode: 0o600 });
console.log(`Wrote ${Object.keys(lines).join(", ")} to ${envTarget} (0600). Project: ${key.project_id ?? "unknown"}`);
console.log("Set WALLETS_MODE=live and restart the punchy container when ready.");
