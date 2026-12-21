import "server-only";

export interface WalletAvailability {
  apple: boolean;
  google: boolean;
  web: boolean;
}

/**
 * Apple Wallet is "coming soon" until the Apple Developer account, Pass Type ID
 * certificate and APNs key are provisioned. Flip APPLE_WALLET_ENABLED=true then;
 * all Apple code (pass builder, PassKit web service, APNs push) already exists.
 * Google needs an issuer ID plus a signing identity: either a service account key
 * (GOOGLE_WALLET_AUTH=key) or keyless workload identity + impersonation
 * (GOOGLE_WALLET_AUTH=impersonated). The web fallback card is always available.
 */
export function walletAvailability(): WalletAvailability {
  const live = process.env.WALLETS_MODE === "live" && Boolean(process.env.GOOGLE_WALLET_ISSUER_ID);
  const mode = process.env.GOOGLE_WALLET_AUTH ?? "key";
  const hasKey = Boolean(process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL && process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64);
  const hasImpersonation = Boolean(
    process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL &&
    (process.env.GOOGLE_APPLICATION_CREDENTIALS || process.env.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64),
  );
  return {
    apple: process.env.APPLE_WALLET_ENABLED === "true",
    google: live && (mode === "key" ? hasKey : mode === "impersonated" ? hasImpersonation : false),
    web: true,
  };
}
