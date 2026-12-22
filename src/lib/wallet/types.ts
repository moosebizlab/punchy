import type { Locale } from "@/i18n/config";

export interface LocalizedCardText {
  headerTitle: string;
  rewardDescription: string;
  terms: string;
}

export interface PassDesign {
  brandColor: string;
  backgroundColor?: string;
  foregroundColor?: string;
  labelColor?: string;
  logoUrl?: string | null;
  heroImageUrl?: string | null;
  linkUrl?: string | null;
}

export interface PassBuildInput {
  serialNumber: string;
  authToken: string;
  businessName: string;
  cardName: string;
  cardType: "STAMP" | "POINTS" | "MEMBERSHIP";
  design: PassDesign;
  texts: Record<Locale, LocalizedCardText>;
  defaultLocale: Locale;
  stamps: number;
  points: number;
  stampsRequired: number;
  rewardReady: boolean;
  memberId?: string;
  tier?: string;
  expiryDate?: string;
}

export interface BuiltPass {
  body: Buffer;
  contentType: string;
  filename: string;
  /** true only for a real, Apple-signed .pkpass */
  installable: boolean;
  payload: Record<string, unknown>;
}
