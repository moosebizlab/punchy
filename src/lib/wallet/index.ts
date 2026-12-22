import "server-only";
import { randomUUID } from "node:crypto";
import { prisma } from "@/lib/db";
import { createPassAuthToken, passTokenHash } from "@/lib/auth";
import { computeState, rewardReady, type CardRules, type TxLike } from "@/lib/rewards";
import { logger } from "@/lib/logger";
import type { Locale } from "@/i18n/config";
import type { LocalizedCardText, PassBuildInput, PassDesign } from "./types";
import { buildApplePass } from "./apple";
import { pushApplePass } from "./apns";
import { addGoogleWalletMessage, buildGooglePass, buildGoogleSaveUrl, updateGoogleObject } from "./google";
import type { LocalizedBodies } from "@/lib/messages";

function asRecord(value: unknown): Record<string, unknown> {
  return value && typeof value === "object" && !Array.isArray(value) ? (value as Record<string, unknown>) : {};
}

export async function issuePass(params: {
  businessId: string; customerId: string; cardId: string; walletType: "APPLE" | "GOOGLE" | "WEB";
}): Promise<{ id: string; serialNumber: string; authToken: string }> {
  const existing = await prisma.pass.findUnique({
    where: { customerId_cardId_walletType: { customerId: params.customerId, cardId: params.cardId, walletType: params.walletType } },
  });
  if (existing) {
    // Token is stored only as a hash, so re-issue a fresh signed token for this download.
    const authToken = createPassAuthToken(existing.serialNumber);
    await prisma.pass.update({ where: { id: existing.id }, data: { authTokenHash: passTokenHash(authToken), lastUpdatedAt: new Date() } });
    return { id: existing.id, serialNumber: existing.serialNumber, authToken };
  }
  const serialNumber = `PNC-${randomUUID().replace(/-/g, "").slice(0, 20).toUpperCase()}`;
  const authToken = createPassAuthToken(serialNumber);
  const pass = await prisma.pass.create({
    data: {
      businessId: params.businessId,
      customerId: params.customerId,
      cardId: params.cardId,
      walletType: params.walletType,
      serialNumber,
      authTokenHash: passTokenHash(authToken),
      applePassType: params.walletType === "APPLE" ? (process.env.APPLE_PASS_TYPE_IDENTIFIER ?? null) : null,
      googleObjectId: params.walletType === "GOOGLE" ? serialNumber : null,
    },
  });
  // Racha-inspired welcome stamp: a card that has already started gets finished.
  const card = await prisma.card.findFirst({ where: { id: params.cardId, businessId: params.businessId } });
  const welcome = Number((card?.rules as Record<string, unknown> | null)?.welcomeStamps ?? 0);
  if (welcome > 0) {
    await prisma.transaction.create({ data: {
      businessId: params.businessId, customerId: params.customerId, cardId: params.cardId,
      passId: pass.id, type: "STAMP", amount: Math.min(welcome, 5), balanceAfter: Math.min(welcome, 5),
      idempotencyKey: `welcome:${pass.serialNumber}`, metadata: { welcome: true },
    } }).catch((error) => logger.warn("wallet.welcome_stamp_skipped", { serial: pass.serialNumber, error: String(error) }));
  }
  logger.info("wallet.pass_issued", { businessId: params.businessId, passId: pass.id, walletType: params.walletType });
  return { id: pass.id, serialNumber, authToken };
}

export async function loadPassBuildInput(serialNumber: string, authToken?: string): Promise<PassBuildInput | null> {
  const pass = await prisma.pass.findUnique({
    where: { serialNumber },
    include: {
      customer: true, card: { include: { texts: true } }, business: true,
    },
  });
  if (!pass) return null;
  const txs = await prisma.transaction.findMany({ where: { businessId: pass.businessId, customerId: pass.customerId, cardId: pass.cardId }, orderBy: { createdAt: "asc" } });
  const state = computeState(txs as unknown as TxLike[]);
  const design = asRecord(pass.card.design) as unknown as PassDesign;
  const rules = asRecord(pass.card.rules) as unknown as CardRules;
  const texts: Record<Locale, LocalizedCardText> = {} as Record<Locale, LocalizedCardText>;
  for (const t of pass.card.texts) {
    texts[t.locale as Locale] = { headerTitle: t.headerTitle, rewardDescription: t.rewardDescription, terms: t.terms };
  }
  const fallback = texts[pass.card.defaultLocale as Locale] ?? { headerTitle: pass.card.name, rewardDescription: "", terms: "" };
  for (const loc of ["en", "fr", "es"] as Locale[]) if (!texts[loc]) texts[loc] = fallback;
  const stampsRequired = rules.stampsRequired ?? 10;
  return {
    serialNumber: pass.serialNumber,
    authToken: authToken ?? "",
    businessName: pass.business.name,
    cardName: pass.card.name,
    cardType: pass.card.type,
    design: {
      brandColor: design.brandColor ?? pass.business.brandColor,
      backgroundColor: design.backgroundColor,
      foregroundColor: design.foregroundColor,
      labelColor: design.labelColor,
      logoUrl: design.logoUrl ?? pass.business.logoUrl,
      heroImageUrl: design.heroImageUrl ?? null,
      linkUrl: design.linkUrl ?? null,
    },
    texts,
    defaultLocale: pass.card.defaultLocale as Locale,
    stamps: state.stamps,
    points: state.points,
    stampsRequired,
    rewardReady: rewardReady(rules, state),
    memberId: pass.serialNumber.slice(-8),
    tier: typeof rules.tier === "string" ? rules.tier : undefined,
  };
}

export async function buildPassFor(serialNumber: string, wallet: "APPLE" | "GOOGLE", authToken: string) {
  const input = await loadPassBuildInput(serialNumber, authToken);
  if (!input) return null;
  return wallet === "APPLE" ? buildApplePass(input) : buildGooglePass(input);
}

export async function googleSaveUrl(serialNumber: string): Promise<string | null> {
  const input = await loadPassBuildInput(serialNumber);
  if (!input) return null;
  return buildGoogleSaveUrl(input);
}

/** Push a localized promo to every wallet pass belonging to a serial number. */
export async function sendWalletMessage(serialNumber: string, bodies: LocalizedBodies): Promise<{ google: boolean; apple: boolean }> {
  const input = await loadPassBuildInput(serialNumber);
  const passes = await prisma.pass.findMany({ where: { serialNumber } });
  if (!input || passes.length === 0) return { google: false, apple: false };
  let google = false; let apple = false;
  // Only saved Google Wallet objects can receive addMessage notifications; web fallback
  // passes have no object and would 404. Apple passes are refreshed separately below.
  if (passes.some((p) => p.walletType === "GOOGLE")) {
    try { google = await addGoogleWalletMessage(input, bodies); } catch (error) { logger.warn("wallet.message_google_failed", { serialNumber, error: String(error) }); }
  }
  const applePass = passes.find((p) => p.walletType === "APPLE");
  if (applePass) { try { apple = Boolean(await pushApplePass(applePass.id)); } catch (error) { logger.warn("wallet.message_apple_failed", { serialNumber, error: String(error) }); } }
  return { google, apple };
}

/** Called after every committed reward action. Apple gets a silent push; Google's object is patched. */
export async function notifyPassUpdate(serialNumber: string): Promise<void> {
  const input = await loadPassBuildInput(serialNumber);
  const passes = await prisma.pass.findMany({ where: { serialNumber } });
  if (!input || passes.length === 0) return;
  try {
    const pushed = await pushApplePass(passes.find((p) => p.walletType === "APPLE")?.id ?? "");
    const updated = await updateGoogleObject(input);
    await prisma.pass.updateMany({ where: { serialNumber }, data: { lastUpdatedAt: new Date() } });
    logger.info("wallet.pass_updated", { serialNumber, apnsDevices: pushed, googleObjectUpdated: updated });
  } catch (error) {
    logger.error("wallet.pass_update_failed", { serialNumber, error: String(error) });
  }
}
