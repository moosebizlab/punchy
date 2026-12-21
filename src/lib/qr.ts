import "server-only";
import QRCode from "qrcode";

export async function qrPng(payload: string, size = 512): Promise<Buffer> {
  return QRCode.toBuffer(payload, { type: "png", width: size, margin: 1, errorCorrectionLevel: "M" });
}

export async function qrDataUrl(payload: string, size = 320): Promise<string> {
  return QRCode.toDataURL(payload, { width: size, margin: 1, errorCorrectionLevel: "M" });
}
