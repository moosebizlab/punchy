import "server-only";
import { PDFDocument, StandardFonts, rgb } from "pdf-lib";
import { translate } from "./i18n-server";
import { joinUrl } from "./urls";
import { qrPng } from "./qr";
import type { Locale } from "@/i18n/config";

/** Printable A4 QR poster, localized in the requested language. */
export async function buildPosterPdf(params: { slug: string; businessName: string; locale: Locale }): Promise<Buffer> {
  const { slug, businessName, locale } = params;
  const url = joinUrl(slug, locale);
  const title = await translate(locale, "poster.title");
  const scanMe = await translate(locale, "poster.scanMe");
  const instructions = await translate(locale, "poster.instructions");
  const poweredBy = await translate(locale, "poster.poweredBy");
  const noApp = await translate(locale, "poster.noApp");

  const pdf = await PDFDocument.create();
  const page = pdf.addPage([595.28, 841.89]); // A4
  const font = await pdf.embedFont(StandardFonts.Helvetica);
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold);
  const pink = rgb(1, 0.239, 0.498); // #FF3D7F
  const ink = rgb(0.106, 0.106, 0.122);
  const { width, height } = page.getSize();

  page.drawRectangle({ x: 0, y: height - 150, width, height: 150, color: pink });
  page.drawText(businessName.slice(0, 40), { x: 48, y: height - 70, size: 16, font: bold, color: rgb(1, 1, 1) });
  page.drawText(title.slice(0, 60), { x: 48, y: height - 110, size: 27, font: bold, color: rgb(1, 1, 1) });

  const png = await qrPng(url, 900);
  const qr = await pdf.embedPng(png);
  const qrSize = 360;
  page.drawImage(qr, { x: (width - qrSize) / 2, y: height - 560, width: qrSize, height: qrSize });

  page.drawText(scanMe, { x: 48, y: height - 595, size: 22, font: bold, color: ink });
  wrapText(page, instructions, 48, height - 630, 500, 15, font, 13, ink);
  page.drawText(url, { x: 48, y: height - 700, size: 11, font, color: pink });
  page.drawText(noApp, { x: 48, y: 90, size: 12, font, color: ink });
  page.drawText(poweredBy, { x: 48, y: 55, size: 10, font, color: rgb(0.45, 0.45, 0.45) });
  page.drawText("kormexai.com", { x: width - 110, y: 55, size: 10, font: bold, color: pink });
  return Buffer.from(await pdf.save());
}

function wrapText(page: ReturnType<PDFDocument["addPage"]>, text: string, x: number, y: number, maxWidth: number, lineHeight: number, font: Awaited<ReturnType<PDFDocument["embedFont"]>>, size: number, color: ReturnType<typeof rgb>) {
  const words = text.split(" ");
  let line = "";
  let cursor = y;
  for (const word of words) {
    const candidate = line ? `${line} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) > maxWidth) {
      page.drawText(line, { x, y: cursor, size, font, color });
      cursor -= lineHeight;
      line = word;
    } else line = candidate;
  }
  if (line) page.drawText(line, { x, y: cursor, size, font, color });
}
