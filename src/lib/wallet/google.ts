import "server-only";
import { JWT } from "google-auth-library";
import { SignJWT, importPKCS8 } from "jose";
import { logger } from "@/lib/logger";
import { googleWalletOrigins, PUBLIC_BASE_URL } from "@/lib/urls";
import { webCardKey } from "@/lib/web-card-key";
import type { BuiltPass, PassBuildInput } from "./types";
import type { Locale } from "@/i18n/config";

export function issuerId(): string {
  return process.env.GOOGLE_WALLET_ISSUER_ID ?? "";
}
export function classId(suffix?: string): string {
  return `${issuerId()}.${suffix ?? process.env.GOOGLE_WALLET_CLASS_SUFFIX ?? "punchy_loyalty"}`;
}
export function objectId(serialNumber: string): string {
  return `${issuerId()}.${serialNumber}`;
}

function serviceAccount(): { email: string; key: string } | null {
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64;
  if (!email || !key) return null;
  return { email, key: Buffer.from(key, "base64").toString("utf8").replace(/\\n/g, "\n") };
}

/** Localized strings for the Google Wallet object (one entry per locale). */
export function localizedStrings(input: PassBuildInput): Record<string, { header: string; reward: string; terms: string }> {
  const out: Record<string, { header: string; reward: string; terms: string }> = {};
  for (const locale of ["en", "fr", "es"] as Locale[]) {
    const text = input.texts[locale];
    if (!text) continue;
    out[locale] = { header: text.headerTitle, reward: text.rewardDescription, terms: text.terms };
  }
  return out;
}

export function buildGoogleLoyaltyObject(input: PassBuildInput): Record<string, unknown> {
  return {
    id: objectId(input.serialNumber),
    classId: classId(),
    state: "ACTIVE",
    accountId: input.memberId ?? input.serialNumber,
    loyaltyPoints: {
      label: input.cardType === "POINTS" ? "Points" : "Stamps",
      balance: { int: input.cardType === "POINTS" ? input.points : input.stamps },
    },
    textModulesData: [
      { id: "reward", header: "Reward", body: input.texts[input.defaultLocale]?.rewardDescription ?? "" },
      { id: "terms", header: "Terms", body: input.texts[input.defaultLocale]?.terms ?? "" },
    ],
    linksModuleData: { uris: [{ uri: `${PUBLIC_BASE_URL}/card/${input.serialNumber}?k=${webCardKey(input.serialNumber)}`, description: "Web card" }] },
    barcode: { type: "QR_CODE", value: input.serialNumber, alternateText: input.serialNumber },
    heroImage: input.design.logoUrl ? { sourceUri: { uri: input.design.logoUrl } } : undefined,
    hexBackgroundColor: input.design.brandColor.replace("#", ""),
    _localized: localizedStrings(input),
    _origins: googleWalletOrigins(),
  };
}

/** "Add to Google Wallet" JWT save link, signed with the issuer service account. */
export async function buildGoogleSaveUrl(input: PassBuildInput): Promise<string> {
  const account = serviceAccount();
  if (process.env.WALLETS_MODE !== "live" || !account || !issuerId()) {
    logger.info("wallet.google.mock_save_link", { serial: input.serialNumber });
    return `${PUBLIC_BASE_URL}/api/wallet/google/preview?serial=${encodeURIComponent(input.serialNumber)}&k=${webCardKey(input.serialNumber)}`;
  }
  const key = await importPKCS8(account.key, "RS256");
  const token = await new SignJWT({
    iss: account.email,
    aud: "google",
    typ: "savetowallet",
    origins: googleWalletOrigins(),
    payload: { loyaltyObjects: [{ id: objectId(input.serialNumber) }] },
  })
    .setProtectedHeader({ alg: "RS256", typ: "JWT" })
    .setIssuedAt()
    .setIssuer(account.email)
    .setAudience("google")
    .setExpirationTime("1h")
    .sign(key);
  return `https://pay.google.com/gp/v/save/${token}`;
}

/** Patch the Wallet Object after a scan. Google has no push: the object itself changes. */
export async function updateGoogleObject(input: PassBuildInput): Promise<boolean> {
  const account = serviceAccount();
  if (process.env.WALLETS_MODE !== "live" || !account) {
    logger.info("wallet.google.mock_update", { serial: input.serialNumber });
    return false;
  }
  const client = new JWT({
    email: account.email,
    key: account.key,
    scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
  });
  const url = `https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject/${encodeURIComponent(objectId(input.serialNumber))}`;
  const body = buildGoogleLoyaltyObject(input);
  delete body._localized;
  delete body._origins;
  const res = await client.request({ url, method: "PATCH", data: body });
  return res.status === 200;
}

export function buildGooglePass(input: PassBuildInput): BuiltPass {
  const payload = buildGoogleLoyaltyObject(input);
  return {
    body: Buffer.from(JSON.stringify(payload, null, 2)),
    contentType: "application/json",
    filename: `${input.serialNumber}.google-wallet.json`,
    installable: process.env.WALLETS_MODE === "live",
    payload,
  };
}
