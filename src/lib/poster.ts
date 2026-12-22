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
  const cyan = rgb(0, 0.761, 1); // #00C2FF
  const deep = rgb(0.043, 0.341, 0.788); // #0B57C9
  const ink = rgb(0.031, 0.071, 0.149); // #081226
  const { width, height } = page.getSize();

  page.drawRectangle({ x: 0, y: height - 150, width, height: 150, color: cyan });
  page.drawText(businessName.slice(0, 40), { x: 48, y: height - 70, size: 16, font: bold, color: ink });
  page.drawText(title.slice(0, 60), { x: 48, y: height - 110, size: 27, font: bold, color: ink });

  const png = await qrPng(url, 900);
  const qr = await pdf.embedPng(png);
  const qrSize = 360;
  page.drawImage(qr, { x: (width - qrSize) / 2, y: height - 560, width: qrSize, height: qrSize });

  page.drawText(scanMe, { x: 48, y: height - 595, size: 22, font: bold, color: ink });
  wrapText(page, instructions, 48, height - 630, 500, 15, font, 13, ink);
  page.drawText(url, { x: 48, y: height - 700, size: 11, font, color: deep });
  page.drawText(noApp, { x: 48, y: 90, size: 12, font, color: ink });
  page.drawText(poweredBy, { x: 48, y: 55, size: 10, font, color: rgb(0.443, 0.522, 0.706) }); // #7189B4
  page.drawText("kormexai.com", { x: width - 110, y: 55, size: 10, font: bold, color: deep });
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
