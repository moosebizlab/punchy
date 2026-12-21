import { describe, it, expect } from "vitest";
import QRCode from "qrcode";
// pngjs ships no types; it is only used to decode a generated QR for this test.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { PNG } = require("pngjs") as { PNG: { sync: { read: (b: Buffer) => { data: Buffer; width: number; height: number } } } };
import jsQR from "jsqr";
import { normalizeScannedCode } from "../src/lib/scan-code";

/** Proves the camera fallback can decode the exact QR we render on the customer card. */
describe("scanner camera fallback (jsQR)", () => {
  it("decodes a real Punchy card QR from canvas-like RGBA data", async () => {
    const serial = "PNC-ABCDEF1234567890";
    const dataUrl = await QRCode.toDataURL(serial, { width: 320, margin: 1, errorCorrectionLevel: "M" });
    const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
    const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "dontInvert" });
    expect(result?.data).toBe(serial);
    expect(normalizeScannedCode(result!.data)).toBe(serial);
  });

  it("decodes a web-card URL payload and normalizes it to the serial", async () => {
    const url = "https://punchy.chicle.ca/card/PNC-XYZ789?k=abc";
    const dataUrl = await QRCode.toDataURL(url, { width: 320, margin: 1, errorCorrectionLevel: "M" });
    const png = PNG.sync.read(Buffer.from(dataUrl.split(",")[1], "base64"));
    const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height, { inversionAttempts: "dontInvert" });
    expect(result?.data).toBe(url);
    expect(normalizeScannedCode(result!.data)).toBe("PNC-XYZ789");
  });
});
