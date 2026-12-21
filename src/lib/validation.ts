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
  locationId: z.string().max(200).nullable().optional(),
});

export const staffLoginSchema = z.object({
  pin: z.string().min(4).max(12),
});

export const locationSchema = z.object({
  name: z.string().trim().min(2).max(120),
  address: z.string().trim().max(300).optional(),
  latitude: z.number().min(-90).max(90).nullable().optional(),
  longitude: z.number().min(-180).max(180).nullable().optional(),
  geofenceRadiusM: z.number().int().min(10).max(100000).default(200),
});

export const messageSchema = z.object({
  subject: z.string().trim().min(2).max(200),
  bodies: z.object({
    en: z.string().trim().max(1000).optional().default(""),
    fr: z.string().trim().max(1000).optional().default(""),
    es: z.string().trim().max(1000).optional().default(""),
  }),
  channel: z.enum(["PUSH", "EMAIL"]).default("PUSH"),
  locationId: z.string().nullable().optional(),
  radiusM: z.number().int().min(10).max(100000).nullable().optional(),
  segment: z.enum(["ALL", "NEAR_REWARD", "WIN_BACK"]).default("ALL"),
});

export const automationSchema = z.object({
  type: z.enum(["BIRTHDAY", "WIN_BACK", "NEAR_REWARD"]),
  enabled: z.boolean().default(true),
  delayDays: z.number().int().min(1).max(365).default(30),
  cardId: z.string().nullable().optional(),
  bodies: z.object({
    en: z.string().trim().max(1000).optional().default(""),
    fr: z.string().trim().max(1000).optional().default(""),
    es: z.string().trim().max(1000).optional().default(""),
  }),
});

export const proximitySchema = z.object({
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
  serialNumber: z.string().min(6).max(200),
});

export function firstError(error: z.ZodError): string {
  return error.issues[0]?.message ?? "invalid_input";
}
