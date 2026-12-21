import { describe, it, expect, afterEach } from "vitest";
import { walletAvailability } from "../src/lib/wallet/availability";

const original = { ...process.env };
afterEach(() => {
  process.env.APPLE_WALLET_ENABLED = original.APPLE_WALLET_ENABLED;
  process.env.WALLETS_MODE = original.WALLETS_MODE;
  process.env.GOOGLE_WALLET_ISSUER_ID = original.GOOGLE_WALLET_ISSUER_ID;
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
  it("requires live mode + an issuer id for real Google Wallet objects", () => {
    process.env.WALLETS_MODE = "mock";
    expect(walletAvailability().google).toBe(false);
    process.env.WALLETS_MODE = "live";
    process.env.GOOGLE_WALLET_ISSUER_ID = "123456";
    expect(walletAvailability().google).toBe(true);
  });
});
