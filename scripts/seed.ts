/** Local dev seed: one business, owner, staff PIN, one stamp card, one location. */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import type { Locale } from "../src/i18n/config";

const prisma = new PrismaClient();

async function main() {
  const email = "owner@punchy.test";
  const existing = await prisma.business.findUnique({ where: { slug: "demo-cafe" } });
  if (existing) {
    console.log("seed: demo business already exists", existing.id);
    return;
  }
  const trialEndsAt = new Date(Date.now() + 7 * 86_400_000);
  const business = await prisma.business.create({
    data: {
      name: "Demo Café", slug: "demo-cafe", defaultLocale: "es", brandColor: "#00C2FF",
      trialEndsAt,
      users: { create: { email, name: "Demo Owner", passwordHash: await bcrypt.hash("punchy123", 12) } },
      staff: { create: { name: "Counter", pinHash: await bcrypt.hash("1234", 10) } },
      locations: { create: { name: "Main counter", address: "123 Main St" } },
      subscription: { create: { plan: "PRO", status: "TRIALING", trialEndsAt } },
      cards: {
        create: {
          name: "Coffee Club", slug: "coffee-club", type: "STAMP",
          design: { brandColor: "#00C2FF", backgroundColor: "#101C36", foregroundColor: "#F5F9FF", labelColor: "#A8BEE0" },
          rules: { type: "STAMP", stampsRequired: 10, pointsPerVisit: 1, collectBirthday: true, collectPhone: false, rewardTiers: [] },
          defaultLocale: "es",
        },
      },
    },
  });
  // CardText rows are created explicitly because they carry businessId themselves.
  const card = await prisma.card.findFirstOrThrow({ where: { businessId: business.id } });
  for (const [locale, text] of Object.entries({
    en: { headerTitle: "Coffee Club", rewardDescription: "Buy 9 coffees, the 10th is on us", terms: "Valid at Demo Café only." },
    es: { headerTitle: "Club Café", rewardDescription: "Compra 9 cafés, el 10º es cortesía", terms: "Válido solo en Café Demo." },
  })) {
    await prisma.cardText.create({
      data: { businessId: business.id, cardId: card.id, locale: locale as Locale, ...text },
    });
  }
  console.log("seed: created", { business: business.id, email, password: "punchy123", staffPin: "1234", card: card.slug });
}

main().finally(() => prisma.$disconnect());
