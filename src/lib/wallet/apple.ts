import "server-only";
import { PKPass } from "passkit-generator";
import { passkitWebServiceURL, PUBLIC_BASE_URL } from "@/lib/urls";
import { webCardKey } from "@/lib/web-card-key";
import { logger } from "@/lib/logger";
import type { BuiltPass, LocalizedCardText, PassBuildInput } from "./types";
import type { Locale } from "@/i18n/config";

const passType = () => process.env.APPLE_PASS_TYPE_IDENTIFIER ?? "pass.ca.chicle.punchy.loyalty";
const teamId = () => process.env.APPLE_TEAM_IDENTIFIER ?? "";
const orgName = () => process.env.APPLE_ORGANIZATION_NAME ?? "Chicle.ca";

/** pass.strings content for one .lproj folder. Apple localizes through these files. */
export function passStrings(texts: LocalizedCardText, stamps: number, points: number, required: number): string {
  const lines = [
    `"HEADER_TITLE" = "${escapeStrings(texts.headerTitle)}";`,
    `"REWARD_DESCRIPTION" = "${escapeStrings(texts.rewardDescription)}";`,
    `"TERMS" = "${escapeStrings(texts.terms)}";`,
    `"STAMPS_LABEL" = "Stamps";`,
    `"POINTS_LABEL" = "Points";`,
    `"STAMP_COUNT" = "${stamps}/${required}";`,
    `"POINTS_COUNT" = "${points}";`,
  ];
  return lines.join("\n") + "\n";
}

function escapeStrings(value: string): string {
  return value.replace(/\\/g, "\\\\").replace(/"/g, '\\"').replace(/\n/g, " ");
}

/** Pure pass.json builder — webServiceURL is baked in from PUBLIC_BASE_URL. */
export function buildApplePassJson(input: PassBuildInput): Record<string, unknown> {
  const colors = {
    backgroundColor: input.design.backgroundColor ?? input.design.brandColor,
    foregroundColor: input.design.foregroundColor ?? "#FFFFFF",
    labelColor: input.design.labelColor ?? "#FFFFFF",
  };
  const primaryValue = input.cardType === "STAMP"
    ? `${input.stamps}/${input.stampsRequired}`
    : input.cardType === "POINTS" ? String(input.points) : input.memberId ?? input.serialNumber.slice(-8);
  const primaryLabel = input.cardType === "STAMP" ? "STAMPS_LABEL" : input.cardType === "POINTS" ? "POINTS_LABEL" : "Member";

  return {
    formatVersion: 1,
    passTypeIdentifier: passType(),
    teamIdentifier: teamId(),
    organizationName: orgName(),
    description: input.cardName,
    serialNumber: input.serialNumber,
    // Baked into the FIRST issued pass. Must be PUBLIC_BASE_URL, never the request host.
    webServiceURL: passkitWebServiceURL(),
    authenticationToken: input.authToken,
    ...colors,
    logoText: input.businessName,
    relevance: { relevantText: input.texts[input.defaultLocale]?.rewardDescription ?? input.cardName },
    barcodes: [{ format: "PKBarcodeFormatQR", message: input.serialNumber, messageEncoding: "iso-8859-1", altText: input.serialNumber }],
    barcode: { format: "PKBarcodeFormatQR", message: input.serialNumber, messageEncoding: "iso-8859-1" },
    storeCard: {
      headerFields: [{ key: "header", label: "HEADER_TITLE", value: input.cardName }],
      primaryFields: [{ key: "balance", label: primaryLabel, value: primaryValue }],
      secondaryFields: [{ key: "reward", label: "Reward", value: "REWARD_DESCRIPTION" }],
      auxiliaryFields: [
        { key: "status", label: "Status", value: input.rewardReady ? "Reward ready" : input.texts[input.defaultLocale]?.rewardDescription ?? "" },
        ...(input.tier ? [{ key: "tier", label: "Tier", value: input.tier }] : []),
      ],
      backFields: [
        { key: "terms", label: "Terms", value: "TERMS" },
        { key: "web", label: "Web card", value: `${PUBLIC_BASE_URL}/card/${input.serialNumber}?k=${webCardKey(input.serialNumber)}` },
        { key: "serial", label: "Serial", value: input.serialNumber },
      ],
    },
  };
}

function certs(): { wwdr: Buffer; signerCert: Buffer; signerKey: Buffer; signerKeyPassphrase?: string } | null {
  const wwdr = process.env.APPLE_WWDR_CERT_BASE64;
  const cert = process.env.APPLE_PASS_SIGNER_CERT_BASE64;
  const key = process.env.APPLE_PASS_SIGNER_KEY_BASE64;
  if (!wwdr || !cert || !key) return null;
  return {
    wwdr: Buffer.from(wwdr, "base64"),
    signerCert: Buffer.from(cert, "base64"),
    signerKey: Buffer.from(key, "base64"),
    signerKeyPassphrase: process.env.APPLE_PASS_CERT_PASSWORD || undefined,
  };
}

export async function buildApplePass(input: PassBuildInput): Promise<BuiltPass> {
  const passJson = buildApplePassJson(input);
  const payload: Record<string, unknown> = { ...passJson, _lproj: {} };
  const buffers: Record<string, Buffer> = { "pass.json": Buffer.from(JSON.stringify(passJson)) };
  for (const locale of ["en", "fr", "es"] as Locale[]) {
    const text = input.texts[locale];
    if (!text) continue;
    const strings = passStrings(text, input.stamps, input.points, input.stampsRequired);
    buffers[`${locale}.lproj/pass.strings`] = Buffer.from(strings);
    (payload._lproj as Record<string, string>)[`${locale}.lproj`] = strings;
  }
  // A minimal 1x1 PNG icon; owners replace it with their logo through the designer.
  buffers["icon.png"] = MINIMAL_ICON;

  const live = process.env.WALLETS_MODE === "live";
  const cert = certs();
  if (live && cert) {
    const pass = new PKPass(buffers, cert, {
      serialNumber: input.serialNumber,
      webServiceURL: passkitWebServiceURL(),
      authenticationToken: input.authToken,
    });
    return {
      body: pass.getAsBuffer(),
      contentType: "application/vnd.apple.pkpass",
      filename: `${input.serialNumber}.pkpass`,
      installable: true,
      payload,
    };
  }
  // MOCK: a readable pass preview, explicitly NOT an installable .pkpass.
  logger.info("wallet.apple.mock_pass", { serial: input.serialNumber, webServiceURL: passkitWebServiceURL() });
  return {
    body: Buffer.from(JSON.stringify(payload, null, 2)),
    contentType: "application/json",
    filename: `${input.serialNumber}.mock-pass.json`,
    installable: false,
    payload,
  };
}

const MINIMAL_ICON = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/lP8AAAAASUVORK5CYII=",
  "base64",
);
