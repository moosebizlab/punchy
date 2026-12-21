import { describe, it, expect, afterEach } from "vitest";
import { walletAvailability } from "../src/lib/wallet/availability";

const keys = [
  "APPLE_WALLET_ENABLED", "WALLETS_MODE", "GOOGLE_WALLET_ISSUER_ID", "GOOGLE_WALLET_AUTH",
  "GOOGLE_SERVICE_ACCOUNT_EMAIL", "GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64",
  "GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL", "GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64", "GOOGLE_APPLICATION_CREDENTIALS",
];
const original = Object.fromEntries(keys.map((k) => [k, process.env[k]]));
afterEach(() => {
  for (const k of keys) {
    if (original[k] === undefined) delete process.env[k];
    else process.env[k] = original[k];
  }
});

describe("wallet availability", () => {
  it("keeps Apple coming soon by default while the web card always works", () => {
    delete process.env.APPLE_WALLET_ENABLED;
    const a = walletAvailability();
    expect(a.apple).toBe(false);
    expect(a.web).toBe(true);
  });
  it("turns Apple on with the explicit flag only", () => {
    process.env.APPLE_WALLET_ENABLED = "true";
    expect(walletAvailability().apple).toBe(true);
    process.env.APPLE_WALLET_ENABLED = "false";
    expect(walletAvailability().apple).toBe(false);
  });
  it("requires live mode + issuer id + a service account key in key mode", () => {
    process.env.WALLETS_MODE = "mock";
    expect(walletAvailability().google).toBe(false);
    process.env.WALLETS_MODE = "live";
    process.env.GOOGLE_WALLET_ISSUER_ID = "123456";
    delete process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
    delete process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64;
    expect(walletAvailability().google).toBe(false);
    process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL = "sa@project.iam.gserviceaccount.com";
    process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64 = "a2V5";
    expect(walletAvailability().google).toBe(true);
  });
  it("supports keyless WIF impersonation when SA key creation is blocked by org policy", () => {
    process.env.WALLETS_MODE = "live";
    process.env.GOOGLE_WALLET_ISSUER_ID = "123456";
    process.env.GOOGLE_WALLET_AUTH = "impersonated";
    delete process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL;
    delete process.env.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64;
    delete process.env.GOOGLE_APPLICATION_CREDENTIALS;
    expect(walletAvailability().google).toBe(false);
    process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL = "wallet@project.iam.gserviceaccount.com";
    process.env.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64 = "eyJ0eXBlIjoiZXh0ZXJuYWxfYWNjb3VudCJ9";
    expect(walletAvailability().google).toBe(true);
    delete process.env.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64;
    process.env.GOOGLE_APPLICATION_CREDENTIALS = "/etc/punchy/wif.json";
    expect(walletAvailability().google).toBe(true);
  });
});
