import "server-only";

type Level = "debug" | "info" | "warn" | "error";
const order: Record<Level, number> = { debug: 10, info: 20, warn: 30, error: 40 };
const threshold = order[(process.env.LOG_LEVEL as Level) ?? "info"] ?? 20;

export function log(level: Level, event: string, fields: Record<string, unknown> = {}) {
  if (order[level] < threshold) return;
  const line = JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields });
  const sink = level === "error" || level === "warn" ? console.error : console.log;
  sink(line);
  if (level === "error" && process.env.SENTRY_DSN) {
    // Lazy import keeps Sentry out of the hot path when no DSN is configured.
    void import("@sentry/nextjs").then((Sentry) => {
      Sentry.captureMessage(`${event}: ${line}`, "error");
    });
  }
}

export const logger = {
  debug: (e: string, f?: Record<string, unknown>) => log("debug", e, f),
  info: (e: string, f?: Record<string, unknown>) => log("info", e, f),
  warn: (e: string, f?: Record<string, unknown>) => log("warn", e, f),
  error: (e: string, f?: Record<string, unknown>) => log("error", e, f),
};
