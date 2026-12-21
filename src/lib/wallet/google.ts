import "server-only";
import { JWT, GoogleAuth, Impersonated } from "google-auth-library";
import { SignJWT, importPKCS8 } from "jose";
import { logger } from "@/lib/logger";
import { googleWalletOrigins, PUBLIC_BASE_URL } from "@/lib/urls";
import { webCardKey } from "@/lib/web-card-key";
import type { BuiltPass, PassBuildInput } from "./types";
import type { Locale } from "@/i18n/config";
import { localizedBodiesForWallet, type LocalizedBodies } from "@/lib/messages";

export function issuerId(): string {
  return process.env.GOOGLE_WALLET_ISSUER_ID ?? "";
}
export function classId(suffix?: string): string {
  return `${issuerId()}.${suffix ?? process.env.GOOGLE_WALLET_CLASS_SUFFIX ?? "punchy_loyalty"}`;
}
export function objectId(serialNumber: string): string {
  return `${issuerId()}.${serialNumber}`;
}

type SigningIdentity =
  | { mode: "key"; email: string; key: string }
  | { mode: "impersonated"; email: string; client: Impersonated };

/**
 * Two ways to sign a Wallet JWT:
 *  - key: the classical service account JSON key (blocked by some org policies).
 *  - impersonated: keyless Workload Identity Federation ADC -> IAM signBlob.
 *    Set GOOGLE_WALLET_AUTH=impersonated, GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL and
 *    either GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64 or GOOGLE_APPLICATION_CREDENTIALS.
 *    The org policy iam.managed.disableServiceAccountKeyCreation does not apply.
 */
async function signingIdentity(): Promise<SigningIdentity | null> {
  const mode = process.env.GOOGLE_WALLET_AUTH ?? "key";
  if (mode === "impersonated") {
    const email = process.env.GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL;
    const b64 = process.env.GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64;
    const keyFilename = process.env.GOOGLE_APPLICATION_CREDENTIALS;
    if (!email || (!b64 && !keyFilename)) return null;
    const credentials = b64 ? JSON.parse(Buffer.from(b64, "base64").toString("utf8")) : undefined;
    const auth = new GoogleAuth({
      scopes: ["https://www.googleapis.com/auth/cloud-platform"],
      ...(credentials ? { credentials } : { keyFilename }),
    });
    const sourceClient = await auth.getClient();
    return {
      mode: "impersonated", email,
      client: new Impersonated({
        sourceClient, targetPrincipal: email, delegates: [],
        targetScopes: ["https://www.googleapis.com/auth/wallet_object.issuer", "https://www.googleapis.com/auth/cloud-platform"],
      }),
    };
  }
  const email = process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL;
  const key = process.env.GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64;
  if (!email || !key) return null;
  return { mode: "key", email, key: Buffer.from(key, "base64").toString("utf8").replace(/\\n/g, "\n") };
}

function saveClaims(email: string, input: PassBuildInput) {
  return {
    iss: email, aud: "google", typ: "savetowallet", origins: googleWalletOrigins(),
    payload: { loyaltyObjects: [{ id: objectId(input.serialNumber) }] },
    iat: Math.floor(Date.now() / 1000), exp: Math.floor(Date.now() / 1000) + 3600,
  };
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
    hexBackgroundColor: input.design.brandColor,
    _localized: localizedStrings(input),
    _origins: googleWalletOrigins(),
  };
}

function apiClient(account: SigningIdentity) {
  return account.mode === "impersonated" ? account.client : new JWT({
    email: account.email, key: account.key,
    scopes: ["https://www.googleapis.com/auth/wallet_object.issuer"],
  });
}

function objectBody(input: PassBuildInput, includeLogo = true) {
  const body = buildGoogleLoyaltyObject(input);
  delete body._localized;
  delete body._origins;
  if (!includeLogo) delete body.heroImage;
  return body;
}

/** Wallet classes/objects must exist before a save link can reference them. */
export async function ensureGooglePass(input: PassBuildInput): Promise<void> {
  const account = await signingIdentity();
  if (process.env.WALLETS_MODE !== "live" || !account) return;
  const client = apiClient(account);
  const base = "https://walletobjects.googleapis.com/walletobjects/v1";
  const classUrl = `${base}/loyaltyClass/${encodeURIComponent(classId())}`;
  try {
    const existing = await client.request({ url: classUrl, method: "GET" });
    if (existing.status !== 200) throw new Error("class missing");
  } catch {
    const classBody: Record<string, unknown> = {
      id: classId(), programName: input.businessName, issuerName: input.businessName,
      reviewStatus: "UNDER_REVIEW", hexBackgroundColor: input.design.brandColor,
      ...(input.design.logoUrl ? { programLogo: { sourceUri: { uri: input.design.logoUrl }, contentDescription: { defaultValue: { language: input.defaultLocale, value: input.businessName } } } } : {}),
      linksModuleData: { uris: [{ uri: PUBLIC_BASE_URL, description: input.businessName }] },
      textModulesData: [{ id: "reward", header: "Reward", body: input.texts[input.defaultLocale]?.rewardDescription ?? "" }],
    };
    try {
      await client.request({ url: `${base}/loyaltyClass`, method: "POST", data: classBody });
    } catch (error) {
      // Google fetches the logo server-side; a broken/unreachable URL must not block the pass.
      logger.warn("wallet.google.class_insert_retry_without_logo", { error: String(error) });
      delete classBody.programLogo;
      await client.request({ url: `${base}/loyaltyClass`, method: "POST", data: classBody });
    }
    logger.info("wallet.google.class_created", { classId: classId() });
  }
  const objectUrl = `${base}/loyaltyObject/${encodeURIComponent(objectId(input.serialNumber))}`;
  const insertObject = async (includeLogo: boolean) => {
    try {
      await client.request({ url: `${base}/loyaltyObject`, method: "POST", data: objectBody(input, includeLogo) });
      return true;
    } catch (error) {
      if (includeLogo && input.design.logoUrl) {
        // Google fetches heroImage server-side; a stale/unreachable logo must not block the pass.
        logger.warn("wallet.google.object_insert_retry_without_logo", { error: String(error) });
        return insertObject(false);
      }
      throw error;
    }
  };
  try {
    const existing = await client.request({ url: objectUrl, method: "GET" });
    if (existing.status !== 200) throw new Error("object missing");
    await client.request({ url: objectUrl, method: "PATCH", data: objectBody(input, false) });
  } catch {
    await insertObject(true);
    logger.info("wallet.google.object_created", { objectId: objectId(input.serialNumber) });
  }
}

/** "Add to Google Wallet" JWT save link, signed with the issuer service account. */
export async function buildGoogleSaveUrl(input: PassBuildInput): Promise<string> {
  const account = await signingIdentity();
  if (process.env.WALLETS_MODE !== "live" || !account || !issuerId()) {
    logger.info("wallet.google.mock_save_link", { serial: input.serialNumber });
    return `${PUBLIC_BASE_URL}/api/wallet/google/preview?serial=${encodeURIComponent(input.serialNumber)}&k=${webCardKey(input.serialNumber)}`;
  }
  await ensureGooglePass(input);
  if (account.mode === "impersonated") {
    const header = Buffer.from(JSON.stringify({ alg: "RS256", typ: "JWT" })).toString("base64url");
    const body = Buffer.from(JSON.stringify(saveClaims(account.email, input))).toString("base64url");
    const signingInput = `${header}.${body}`;
    const { signedBlob } = await account.client.sign(signingInput);
    const token = `${signingInput}.${Buffer.from(signedBlob, "base64").toString("base64url")}`;
    return `https://pay.google.com/gp/v/save/${token}`;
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
  const account = await signingIdentity();
  if (process.env.WALLETS_MODE !== "live" || !account) {
    logger.info("wallet.google.mock_update", { serial: input.serialNumber });
    return false;
  }
  // Upsert semantics: a scan can happen before the customer ever tapped "Add to Google Wallet".
  await ensureGooglePass(input);
  return true;
}

/** A real Google Wallet pass notification via the addMessage endpoint. */
export async function addGoogleWalletMessage(input: PassBuildInput, bodies: LocalizedBodies): Promise<boolean> {
  const account = await signingIdentity();
  if (process.env.WALLETS_MODE !== "live" || !account) {
    logger.info("wallet.google.mock_message", { serial: input.serialNumber });
    return false;
  }
  const localized = localizedBodiesForWallet(bodies, input.defaultLocale);
  const first = localized[input.defaultLocale] ?? localized.en;
  if (!first) return false;
  const message = {
    messageType: "TEXT",
    header: input.businessName,
    body: first.body,
    localizedHeader: { defaultValue: { language: input.defaultLocale, value: input.businessName } },
    localizedBody: {
      defaultValue: { language: input.defaultLocale, value: first.body },
      translatedValues: Object.entries(localized).map(([language, v]) => ({ language, value: v.body })),
    },
  };
  const client = apiClient(account);
  const url = `https://walletobjects.googleapis.com/walletobjects/v1/loyaltyObject/${encodeURIComponent(objectId(input.serialNumber))}/addMessage`;
  await client.request({ url, method: "POST", data: { message } });
  return true;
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
