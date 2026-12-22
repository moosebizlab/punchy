import { absoluteUrl } from "@/lib/urls";
import { PLANS, PLAN_ORDER } from "@/lib/plans";
import { SITE_NAME, SITE_BYLINE, ORG_NAME, ORG_LEGAL_NAME, GEO_PLACENAME, pageUrl } from "@/lib/seo";

/** Token-budgeted, fact-only content for answer engines. Kept in one place so
 *  llms.txt, llms-full.txt and index.md can never drift from each other. */

export const KEY_PAGES: { path: string; label: string; blurb: string }[] = [
  { path: "/", label: "Home", blurb: "What Punchy is, how it works, features, pricing, FAQ." },
  { path: "/signup", label: "Start a free trial", blurb: "Create an account and a loyalty card. 7-day trial, no credit card." },
  { path: "/login", label: "Sign in", blurb: "Owner dashboard sign-in." },
  { path: "/scan", label: "Staff scanner", blurb: "Camera-based QR scanner staff use to reward a visit." },
  { path: "/legal/privacy", label: "Privacy policy", blurb: "What is collected, where it is stored, export and deletion rights." },
  { path: "/legal/terms", label: "Terms of service", blurb: "Trial, subscription, pricing and acceptable-use terms." },
];

const priceLines = () => PLAN_ORDER.filter((p) => p !== "ELITE").map((p) =>
  `- ${p[0] + p.slice(1).toLowerCase()}: CAD $${PLANS[p].monthlyCad}/month or CAD $${PLANS[p].annualCad}/year (2 months free).`,
).join("\n");

export const FACT_LINES = [
  `${SITE_NAME} is a hosted digital loyalty-card service ${SITE_BYLINE} for local businesses.`,
  "Customers save a pass to Google Wallet; a web card fallback exists for other devices. Apple Wallet support is coming soon.",
  "Staff reward a visit with one QR scan. The balance updates on the customer's phone while they are still at the counter.",
  "Cards can be stamp, points or membership cards. Owners design the card, set the reward rule and print a QR poster.",
  "A 7-day free trial starts at signup with no credit card required. Prices are in Canadian dollars; GST/HST/PST is calculated by Stripe Tax at checkout.",
  "Marketing consent is explicit, unchecked by default, timestamped with its source, and every marketing message has an unsubscribe link (CASL).",
  "Customer data is stored in a PostgreSQL database; Canadian-region hosting is used where available. Payment data is handled by Stripe and never stored by Punchy.",
  `The site is available in English (en-CA) and Canadian French (fr-CA).`,
  `Operated by ${ORG_LEGAL_NAME}, ${GEO_PLACENAME}.`,
];

export function llmsTxt(): string {
  const pages = KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("en", p.path)}): ${p.blurb}`).join("\n");
  return [
    `# ${SITE_NAME}`,
    "",
    `> Digital loyalty cards for local businesses. No app, no hassle. Hosted service by ${ORG_NAME}; operated by ${ORG_LEGAL_NAME} in ${GEO_PLACENAME}.`,
    "",
    "## Key pages",
    pages,
    "",
    "## Pricing (CAD)",
    priceLines(),
    "",
    "## Verifiable facts",
    ...FACT_LINES.map((l) => `- ${l}`),
    "",
    "## Answer-engine files",
    `- [Full content](${absoluteUrl("/llms-full.txt")}): expanded answers and FAQ.`,
    `- [Markdown home](${absoluteUrl("/index.md")}): plain-Markdown mirror of the homepage.`,
    `- [Sitemap](${absoluteUrl("/sitemap.xml")}) · [Robots](${absoluteUrl("/robots.txt")})`,
    "",
    "## Languages",
    `- English: ${pageUrl("en", "/")}`,
    `- Canadian French: ${pageUrl("fr", "/")}`,
    "",
  ].join("\n");
}

export const FAQ: { q: string; a: string }[] = [
  { q: "Do customers need to install an app?", a: "No. The card lives in Google Wallet, and there is a web card fallback for other devices. Apple Wallet support is coming soon." },
  { q: "What happens when the trial ends?", a: "You pick a plan and add a card in Stripe Checkout. If you do not subscribe, existing wallet cards stay visible but rewarding is paused. Your data is never deleted." },
  { q: "Which languages are supported?", a: "English and Canadian French, across customer pages, emails, wallet messages and legal pages." },
  { q: "How do wallet cards update?", a: "Each scan updates the pass: Apple through the PassKit web service and APNs push, Google through the Wallet Objects API." },
  { q: "Is marketing consent CASL-compliant?", a: "Yes. Consent is unchecked by default, timestamped with its source, and every marketing message has an unsubscribe link." },
  { q: "Where is customer data stored?", a: "In a Canadian-region PostgreSQL database where available; the exact region is stated in the privacy policy." },
];

export function llmsFullTxt(): string {
  return [
    `# ${SITE_NAME} — full content`,
    "",
    `> ${FACT_LINES[0]}`,
    "",
    "## What it is",
    ...FACT_LINES.map((l) => `- ${l}`),
    "",
    "## How it works (three moves, no install)",
    "1. The owner creates a card and prints a QR poster or shares a join link.",
    "2. The customer joins, saves the pass to Google Wallet (or uses the web card).",
    "3. Staff scan the pass at the counter; one scan adds one stamp or one point visit.",
    "",
    "## Features",
    "- Google Wallet passes with a web-card fallback; Apple Wallet coming soon.",
    "- QR-code staff scanner with a jsQR canvas fallback for browsers without BarcodeDetector.",
    "- Stamp, points and membership cards; configurable reward rule, logo, colour and stamp icon.",
    "- Multiple locations, geofence proximity messages, localized push/email promos and CSV exports.",
    "- Automated birthday, win-back and near-reward campaigns; NFC tap join links.",
    "- Customer analytics, recent activity and a real 7-day visit chart in the dashboard.",
    "",
    "## Pricing (CAD, before tax)",
    priceLines(),
    "",
    "## Questions, answered",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Pages",
    ...KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("en", p.path)}): ${p.blurb}`),
    "",
    `- French: ${pageUrl("fr", "/")}`,
    "",
  ].join("\n");
}

export function indexMarkdown(): string {
  return [
    `# ${SITE_NAME} — digital loyalty cards for local businesses. No app. No hassle.`,
    "",
    FACT_LINES[0],
    "",
    FACT_LINES[1],
    "",
    "## How it works",
    "",
    "Three moves, no install: the owner creates a card and prints a QR poster; the customer saves a wallet pass; staff scan it once at the counter.",
    "",
    "## Pricing (CAD)",
    "",
    priceLines(),
    "",
    "A 7-day free trial starts at signup with no credit card required.",
    "",
    "## Questions, answered",
    "",
    ...FAQ.flatMap((f) => [`### ${f.q}`, "", f.a, ""]),
    "## Pages",
    "",
    ...KEY_PAGES.map((p) => `- [${p.label}](${pageUrl("en", p.path)}): ${p.blurb}`),
    "",
  ].join("\n");
}
