import "server-only";
import { z } from "zod";

const schema = z.object({
  PUBLIC_BASE_URL: z.string().url().default("https://punchy.chicle.ca"),
  PUNCHY_HOST: z.string().default("punchy.chicle.ca"),
  APP_CHICLE_HOST: z.string().default("app.chicle.ca"),
  DATABASE_URL: z.string().min(1).optional(),
  SESSION_SECRET: z.string().min(16).default("dev-only-insecure-session-secret-change-me"),
  PASS_TOKEN_SECRET: z.string().min(16).default("dev-only-insecure-pass-secret-change-me"),
  CRON_SECRET: z.string().default("dev-cron-secret"),
  STRIPE_SECRET_KEY: z.string().optional(),
  STRIPE_WEBHOOK_SECRET: z.string().optional(),
  RESEND_API_KEY: z.string().optional(),
  EMAIL_FROM: z.string().default("Punchy <hello@punchy.chicle.ca>"),
  EMAIL_MODE: z.enum(["log", "live"]).default("log"),
  WALLETS_MODE: z.enum(["mock", "live"]).default("mock"),
  STORAGE_BACKEND: z.enum(["local", "s3"]).default("local"),
  SENTRY_DSN: z.string().optional(),
  LOG_LEVEL: z.string().default("info"),
});

export const env = schema.parse(process.env);
