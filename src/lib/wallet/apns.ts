import "server-only";
import { logger } from "@/lib/logger";
import { prisma } from "@/lib/db";

/** Sends a silent APNs push to every device registered for a pass. Apple then
 *  calls GET /v1/passes/... on the PassKit web service to fetch the new pass. */
export async function pushApplePass(passId: string): Promise<number> {
  const regs = await prisma.deviceRegistration.findMany({ where: { passId } });
  if (regs.length === 0) return 0;
  if (process.env.WALLETS_MODE !== "live" || !process.env.APPLE_APNS_PRIVATE_KEY_BASE64) {
    logger.info("wallet.apns.mock_push", { passId, devices: regs.length });
    return regs.length;
  }
  const { ApnsClient, Notification } = await import("apns2");
  const client = new ApnsClient({
    team: process.env.APPLE_TEAM_IDENTIFIER ?? "",
    keyId: process.env.APPLE_APNS_KEY_ID ?? "",
    signingKey: Buffer.from(process.env.APPLE_APNS_PRIVATE_KEY_BASE64, "base64").toString("utf8"),
    defaultTopic: process.env.APPLE_APNS_TOPIC ?? process.env.APPLE_PASS_TYPE_IDENTIFIER ?? "",
    host: process.env.APPLE_APNS_ENVIRONMENT === "sandbox" ? "api.sandbox.push.apple.com" : "api.push.apple.com",
  });
  let sent = 0;
  for (const reg of regs) {
    try {
      await client.send(new Notification(reg.pushToken)); // Apple pass updates expect an empty payload
      sent += 1;
    } catch (error) {
      logger.warn("wallet.apns.failed", { passId, error: String(error) });
    }
  }
  return sent;
}
