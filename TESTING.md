# TESTING.md — Punchy Phase 1

Two parts: automated checks (run on every change) and a manual QA script you repeat in
**English, French (fr-CA) and Spanish (es-419)**.

---

## Phase 2 manual QA (repeat in EN, FR, ES)

1. Sign in as an owner, open **Locations** (`/dashboard/locations`) and add a store with
   coordinates and a geofence radius (e.g. 300 m). Edit the radius, then delete and re-add.
2. Open **Messages** (`/dashboard/messages`). Compose a subject and a body in English,
   French and Spanish, choose Wallet push, target the location, and send. Confirm the
   "sent to N customers" notice and the row in Past messages. Consenting customers only.
3. With a French-joined customer's card, call `POST /api/proximity/check?k=<card key>`
   with coordinates inside the geofence; verify the returned body is French (`Bonjour`)
   and `locale=fr`. Repeat outside the radius: no messages.
4. On Customers and Transactions pages use **Export ... (CSV)**; check headers are in the
   page's language and that commas/quotes in names are escaped.
5. Scan a card with a location selected; confirm the transaction carries that location and
   a receipt email is emitted in the customer's language (`EMAIL_MODE=log` in test mode).
6. Verify plan gates: on Starter, CSV export and proximity send return 403; Growth allows
   one push message per month; Pro is unlimited.
7. Confirm the pricing page no longer labels "Store proximity messages" or
   "Unlimited push messages" as coming soon; only the Phase 3 roadmap note remains.

## Phase 3 manual QA (repeat in EN, FR, ES)

1. `/dashboard/automations`: enable Birthday with text in all three languages and save.
2. Create a consenting customer whose birthday is today (join form has the optional
   birthday field). Run `bash /opt/chicle/punchy/deploy/linode/cron.sh`; expect
   `{"ok":true,"automations":N,"sent":1,...}` and a French/Spanish delivery row.
3. Turn the automation off and confirm no delivery on the next sweep. Enable Win-back
   with `delayDays`, and Near-reward; verify the eligibility rules in `npm test`.
4. On a customer card, copy the 6-digit **Short code** and enter it in the staff
   scanner's manual field; the stamp must land on the correct card.
5. Set `Card.rules.welcomeStamps=1` in the designer/DB, join a new card and confirm a
   `welcome:<serial>` transaction gives it a starting stamp. Set `cooldownMinutes=60`
   and confirm a second immediate scan is blocked.
6. Tap `/t/<slug>` (or `/fr/t/<slug>`) — it must redirect to the join page with
   `src=NFC_TAG`; join and check `consentSource=NFC_TAG` in the database.
7. Send a promo with the `NEAR_REWARD` and `WIN_BACK` audience segments.

## A. Automated

```bash
npm run i18n:check        # 385 keys per locale, parity + no empty strings
npm run typecheck
npm test                  # 28 unit tests: entitlements, reward state machine,
                          # cooldown, URLs, i18n, signed pass tokens, Stripe signatures
npm run test:integration  # real Postgres: idempotency, cooldown, tenant isolation,
                          # audit log, redeem, void, P2034 retry
npm run build
npm run verify            # i18n + typecheck + unit tests + build
```

Integration needs `DATABASE_URL`/`DIRECT_URL` (local Docker Postgres from the README) and
`NODE_OPTIONS=--conditions=react-server` is applied by the `test:integration` script.

---

## B. Local HTTP smoke (already exercised in this build)

With `npm run build && npm run start` on port 3000:

```bash
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/            # 200 EN hero
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/fr           # 200 FR hero
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/es           # 200 ES hero
curl -I -H 'Host: app.chicle.ca' http://127.0.0.1:3000/punchy/fr/pricing  # 301 canonical
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/sitemap.xml
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/robots.txt
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/manifest.webmanifest
```

The full join → wallet → scan flow is exercised end-to-end over HTTP (19 assertions) and the
owner flow (11 assertions): signup, trial banner, onboarding, card creation, dashboard in three
languages, poster PDF, Apple mock pass payload (`webServiceURL`, `.lproj`), Google save link,
staff PIN login, stamp/idempotent retry/cooldown/void, and host-only cookies.

---

## C. Manual QA script — repeat for EN, FR, ES

Open the site in the language under test:
`https://punchy.chicle.ca/` (EN), `/fr` (FR), `/es` (ES). Use the language switcher in the
header/footer and confirm the URL prefix changes, `<html lang>` becomes `en-CA`/`fr-CA`/`es-419`,
and all visible strings change (no English leftovers in FR, especially the join form, consent
text, dashboard banners, poster PDF and emails).

| # | Step | What to check |
| --- | --- | --- |
| 1 | Signup | `/signup`, `/fr/signup`, `/es/signup` → create account with a fresh email. No card requested. Redirect to onboarding. Host-only `punchy_owner_session` cookie (no `Domain` attribute). |
| 2 | Trial start | Dashboard shows the translated "X days left in your trial" banner (FR: « X jours restants à votre essai », ES: « X días restantes de tu prueba ») with a Subscribe button. Welcome email arrives in the owner's language (Resend log in dev). |
| 3 | Onboarding | Four-step wizard with live card preview: business name, logo, brand colour, reward rule, default language. Finish creates the card; confirm the card appears in the designer. |
| 4 | Designer + poster | Save colours/rules/texts per language. Copy the join link; download the QR poster PDF and confirm its text is in the chosen language and the QR resolves to `https://punchy.chicle.ca/...` (no `/punchy`). |
| 5 | Join card | Open the join link in a private window. Confirm name/email, optional phone/birthday (only if the plan enabled them), and the CASL consent checkbox **unchecked by default**. Submit; the web fallback card appears with a QR. |
| 6 | Add to wallet | **Apple is "coming soon"** — confirm the translated "Coming soon" badge (FR « Bientôt disponible », ES « Próximamente ») and that the Apple download returns 503. Google: the save link opens Google Wallet with a localized Loyalty Object (mock preview until the issuer account is ready). On an unsupported device, confirm the web card fallback. |
| 7 | Scan stamp | Staff PWA `/scan` (or `/fr/scan`, `/es/scan`) → sign in with business slug + PIN (Settings → reset PIN). Scan the card QR, tap Add stamp. Confirm the wallet pass updates (Apple push arrives; Google object changes). A second immediate scan must show the cooldown message; a retry of the same action must not double-stamp. |
| 8 | Redeem | Fill the card to its reward threshold, tap Redeem reward; stamps reset (or the points tier is spent). Undo last action restores the previous balance. Check the transaction list and AuditLog. |
| 9 | Trial ending | With Stripe CLI: `stripe trigger customer.subscription.trial_will_end` → owner gets the "trial ends in 3 days" email in their language. Let the trial lapse (or use the Cron endpoint) → dashboard shows the read-only/reactivating prompt, rewarding returns `READ_ONLY`, existing wallet cards still display. |
| 10 | Subscribe | Subscribe button → Stripe Checkout in the owner's locale (`en`/`fr`/`es`), CAD prices, taxes noted, `WELCOME10` promo accepted. Complete with `4242...`; `checkout.session.completed` + `invoice.paid` webhooks flip the subscription to ACTIVE and send the receipt email. Portal link opens for invoices/payment method/cancellation. |
| 11 | Payment failure | `stripe trigger invoice.payment_failed` → PAST_DUE with a 7-day grace, warning email in the owner's language, banner shows remaining grace days. After grace (or Cron), read-only again. |
| 12 | Cancel | Cancel in the Customer Portal; `customer.subscription.deleted` → CANCELED, read-only prompt, no customer data deleted. |
| 13 | Privacy | `/legal/privacy` and `/legal/terms` in all three languages; export/delete endpoints; unsubscribe link in every marketing email. |
| 14 | Host checks | `curl -I https://app.chicle.ca/punchy/fr/pricing` → `301 https://punchy.chicle.ca/fr/pricing`; `https://punchy.chicle.ca/` → 200 with `<link rel="canonical">` and `hreflang` en-CA/fr-CA/es-419/x-default; `/sitemap.xml` and `/robots.txt` use only canonical URLs; `Set-Cookie` has no `Domain`. |

### Billing test cards
`4242 4242 4242 4242` succeeds; `4000 0000 0000 0341` fails. Use Stripe **test mode** for the
whole script; follow the live-mode checklist in README §9 only after all rows pass.

### What is NOT verifiable locally
Apple Wallet is deliberately deferred ("coming soon") at launch. Real Apple-signed `.pkpass` installation, APNs pushes, Google Wallet object creation, live
Stripe Checkout, and Resend delivery require the accounts in README §3. Until then
`WALLETS_MODE=mock` / `EMAIL_MODE=log` / `APPLE_WALLET_ENABLED=false` are used; the mock pass download is explicitly flagged
`x-punchy-installable-pass: false`, so a QA pass must never be reported as "installed in Wallet".