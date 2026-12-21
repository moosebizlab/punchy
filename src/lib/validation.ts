import { z } from "zod";
import { locales } from "@/i18n/config";

export const localeSchema = z.enum(locales);
export const cardTypeSchema = z.enum(["STAMP", "POINTS", "MEMBERSHIP"]);
export const planSchema = z.enum(["STARTER", "GROWTH", "PRO", "ELITE"]);

export const signupSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(8).max(128),
  businessName: z.string().trim().min(2).max(120),
  locale: localeSchema.default("en"),
});

export const loginSchema = z.object({
  email: z.string().trim().toLowerCase().email(),
  password: z.string().min(1),
});

export const cardDesignSchema = z.object({
  name: z.string().trim().min(2).max(120),
  type: cardTypeSchema,
  brandColor: z.string().regex(/^#[0-9a-fA-F]{6}$/),
  backgroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  foregroundColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  labelColor: z.string().regex(/^#[0-9a-fA-F]{6}$/).optional(),
  logoUrl: z.string().max(500).nullable().optional(),
  stampsRequired: z.number().int().min(2).max(50).optional(),
  pointsPerVisit: z.number().int().min(1).max(1000).optional(),
  rewardDescription: z.string().max(500).optional(),
  terms: z.string().max(1000).optional(),
  defaultLocale: localeSchema.default("en"),
});

export const joinSchema = z.object({
  name: z.string().trim().min(2).max(120),
  email: z.string().trim().toLowerCase().email(),
  phone: z.string().trim().max(40).optional(),
  birthday: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
  marketingConsent: z.boolean().default(false),
  wallet: z.enum(["APPLE", "GOOGLE", "WEB"]).default("WEB"),
  locale: localeSchema.default("en"),
  consentSource: z.enum(["JOIN_LINK", "QR_POSTER", "NFC_TAG", "IMPORT", "API"]).default("JOIN_LINK"),
});

export const scanSchema = z.object({
  serialNumber: z.string().min(6).max(200),
  action: z.enum(["STAMP", "POINTS", "REDEEM", "VOID"]),
  amount: z.number().int().min(1).max(100).optional(),
  idempotencyKey: z.string().uuid().or(z.string().min(8).max(200)),
});

export const staffLoginSchema = z.object({
  pin: z.string().min(4).max(12),
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "invalid_input";
}
