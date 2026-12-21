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
 * Google's save link also needs GOOGLE_WALLET_ISSUER_ID; until then it uses the
 * documented mock preview. The web fallback card is always available.
 */
export function walletAvailability(): WalletAvailability {
  return {
    apple: process.env.APPLE_WALLET_ENABLED === "true",
    google: process.env.WALLETS_MODE === "live" && Boolean(process.env.GOOGLE_WALLET_ISSUER_ID),
    web: true,
  };
}
