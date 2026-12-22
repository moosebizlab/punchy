# Punchy — digital loyalty cards by chicle.ca

Punchy is a multi-tenant SaaS for local businesses: owners design a loyalty card, customers
save it to Apple Wallet or Google Wallet with no app download, and staff reward visits by
scanning the pass QR. Wallet passes update live after every scan.

This repository is **Phase 1 (MVP)**, in English (en-CA) and Canadian French (fr-CA). Spanish was retired; a separate Spanish-only MXN instance lives on the `mx` branch at https://punchy.kormexai.com/.

> Hosting note: `app.chicle.ca` is the existing Chicle Studio **Laravel/Inertia app on Linode**.
> Punchy runs as its OWN container on that same Linode, in a separate folder
> `/opt/chicle/punchy`, served by the same `chicle-nginx`. No Vercel account, no extra bill.
> The Laravel tree and its nginx paths are untouched; only a new nginx server block for
> `punchy.chicle.ca` and a `/punchy` 301 location are added. The Next.js middleware still
> implements the full host-rewrite/redirect contract. Cookies stay host-only for
> punchy.chicle.ca, which is why `app.chicle.ca/punchy/*` redirects to the canonical host
> instead of serving the app there (that host belongs to Studio and its sessions).

---

## 1. Stack

| Concern | Choice |
| --- | --- |
| Framework | Next.js 16 App Router + TypeScript + Tailwind 4 |
| Hosting | existing Linode: `punchy` Docker container behind `chicle-nginx`, alongside Studio |
| Database | PostgreSQL (Neon / Supabase) via Prisma 6, migrations committed |
| i18n | next-intl, `en` / `fr` (fr-CA) / `es` (es-419), CI key-parity gate |
| Owner auth | email + password (bcrypt) and Google OAuth; JWS sessions in host-only cookies |
| Staff auth | bcrypt-hashed PIN, separate host-only session |
| Apple Wallet | `passkit-generator`, PassKit web service, APNs push |
| Google Wallet | Wallet Objects API (`loyaltyClass`/`loyaltyObject`), service-account JWT |
| Email | Resend (log-mode fallback for local dev) |
| Storage | S3-compatible (local FS adapter for dev) |
| Billing | Stripe Billing / Checkout / Customer Portal / Stripe Tax, CAD |
| Jobs | host crontab → `deploy/linode/cron.sh` → `/api/cron/subscriptions` (daily) |
| Observability | structured JSON logs + optional Sentry (`instrumentation.ts`) |
| Tests | Vitest (unit) + a Postgres integration suite |

---

## 2. Architecture: URLs, hosts, cookies

The public domain is **https://punchy.chicle.ca**. Canonical URLs never contain `/punchy`.

```
punchy.chicle.ca/                -> (rewrite) /punchy/en/
punchy.chicle.ca/fr/pricing      -> (rewrite) /punchy/fr/pricing
punchy.chicle.ca/es/join/coffee  -> (rewrite) /punchy/es/join/coffee
punchy.chicle.ca/api/stripe/webhook -> (rewrite) /punchy/api/stripe/webhook
app.chicle.ca/punchy/*           -> 301 https://punchy.chicle.ca/*
```

- `src/middleware.ts` is the single chain: canonical 301 → `/punchy` rewrite → locale
  negotiation (saved `punchy_locale` cookie → `Accept-Language` → `en`). `en` has no prefix;
  `/fr` and `/es` do. No `basePath` is set anywhere, so the rest of `app.chicle.ca` is unaffected.
- `/api/*`, `/sitemap.xml`, `/robots.txt` and `/manifest.webmanifest` are also rewritten under
  `/punchy/*` internally, so the public webhook URL works while all code lives in one folder.
- **Every absolute URL** (emails, QR codes, join links, Apple `webServiceURL`, Google Wallet
  origins, Stripe success/cancel/return, webhook endpoint, canonical/hreflang/sitemap) comes from
  the single `PUBLIC_BASE_URL` env var through `src/lib/urls.ts`. Apple bakes `webServiceURL` into
  the first issued pass, so set `PUBLIC_BASE_URL` correctly **before** issuing any pass.
- Cookies (`punchy_owner_session`, `punchy_staff_session`, `punchy_csrf`, `punchy_locale`) are
  written without a `Domain` attribute → **host-only** for punchy.chicle.ca. Session cookies are
  httpOnly, SameSite=Lax, Secure on HTTPS.
- `metadata` (canonical + hreflang), `/sitemap.xml`, `/robots.txt` and the PWA manifest are
  generated from `PUBLIC_BASE_URL`.

### Data isolation
Every tenant-owned Prisma row carries `businessId`. All mutations resolve the business from the
signed session and re-check `businessId` in the query. `entitlements(business)` in
`src/lib/entitlements.ts` is the central authority for plan limits; it is called by every
server-side mutation, never only in the UI. Reward writes go through `recordAction()` in
`src/lib/rewards-db.ts`: a Serializable transaction, unique idempotency key, 20s cooldown,
`AuditLog` row, and P2034 retry. Wallet pushes happen outside the transaction (best effort).

### Card types
`STAMP` (buy 9, 10th free, resets on redeem), `POINTS` (per visit / per dollar, reward tiers),
`MEMBERSHIP` (static member ID, optional tier/expiry). Card text is stored per locale in
`CardText` with fallback to `card.defaultLocale`; Apple `.lproj/pass.strings` and Google
localized strings are generated from the same rows.

---

## 3. Accounts you must create (owner actions)

| # | Account | What you need from it |
| --- | --- | --- |
| 1 (optional, deferred) | Apple Developer Program | Team ID, Pass Type ID, Pass certificate (P12 → PEM), WWDR G4 cert, APNs Auth Key (.p8) + Key ID |
| 2 | Google Pay & Wallet Console + GCP | Issuer ID, service-account email + private key, Wallet Objects API enabled, publishing access |
| 3 | Stripe | test-mode secret/publishable/webhook keys, Stripe Tax registration, seeded price IDs, portal config |
| 4 | Resend | API key + verified sending domain (SPF/DKIM) |
| 5 | Neon or Supabase | `DATABASE_URL` + `DIRECT_URL`; prefer a Canadian region for PIPEDA |
| 6 | S3-compatible bucket | Supabase Storage / Cloudflare R2 for logos (or use the local adapter) |
| 7 | Linode (existing) | SSH access, Docker, `/opt/chicle/punchy` folder, nginx config, host crontab, LE cert for `punchy.chicle.ca` |
| 8 | Google Cloud OAuth client | owner Google sign-in client ID/secret + redirect URI |
| 9 | Sentry (optional) | DSN |

---

## 4. Local setup

Requirements: Node 22+, npm, Docker (for a local Postgres), Stripe CLI for webhook testing.
`apns2` is pinned to 12.x because 14.x requires Node >=24 while the Linode container runs Node 22.

```bash
git clone <this repo> punchy && cd punchy
npm install
cp .env.example .env.local          # fill in the values below
docker run -d --name punchy-postgres \
  -e POSTGRES_USER=punchy -e POSTGRES_PASSWORD=punchy -e POSTGRES_DB=punchy \
  -p 5432:5432 postgres:16-alpine
export DATABASE_URL='postgresql://punchy:punchy@localhost:5432/punchy?schema=public'
export DIRECT_URL="$DATABASE_URL"
npm run db:generate
npm run db:migrate                 # or npm run db:deploy for a committed migration
npm run db:seed                   # demo business, owner, staff PIN, stamp card
npm run dev                       # http://localhost:3000/punchy/en (or use the Host header below)
```

Local dev adapters (`WALLETS_MODE=mock`, `EMAIL_MODE=log`, `STORAGE_BACKEND=local`) let the
entire flow run without Apple/Google/Stripe/Resend credentials. Mock wallet downloads are
explicitly **not** installable `.pkpass` files (the response carries
`x-punchy-installable-pass: false`); emails are written to structured logs.

To exercise the real host contract locally:

```bash
curl -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/            # 200, rewritten
curl -I -H 'Host: punchy.chicle.ca' http://127.0.0.1:3000/fr/       # 308 -> /fr (trailing slash)
curl -I -H 'Host: app.chicle.ca'  http://127.0.0.1:3000/punchy/fr/pricing  # 301 canonical
```

### Verification commands
```bash
npm run i18n:check       # fails if any locale is missing a key
npm run typecheck
npm test                 # 28 unit tests
npm run test:integration # requires DATABASE_URL/DIRECT_URL; real Postgres reward-write suite
npm run build
npm run verify           # all of the above except integration
```
CI should run `npm run verify` and `npm run test:integration` against a service Postgres.

---

## 5. Environment variables (all of them)

The authoritative, commented list is `.env.example`. Never commit real keys.

| Group | Variables |
| --- | --- |
| Core / domains | `PUBLIC_BASE_URL`, `PUNCHY_HOST`, `APP_CHICLE_HOST`, `NODE_ENV`, `SESSION_SECRET`, `PASS_TOKEN_SECRET`, `CRON_SECRET`, `LOG_LEVEL` |
| Database | `DATABASE_URL` (pooled), `DIRECT_URL` (migrations), `PUNCHY_DB_PASSWORD` (Linode `punchy-db` container) |
| Owner auth | `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI` |
| Apple Wallet | `APPLE_PASS_TYPE_IDENTIFIER`, `APPLE_TEAM_IDENTIFIER`, `APPLE_ORGANIZATION_NAME`, `APPLE_PASS_CERT_P12_BASE64`, `APPLE_PASS_CERT_PASSWORD`, `APPLE_PASS_SIGNER_CERT_BASE64`, `APPLE_PASS_SIGNER_KEY_BASE64`, `APPLE_WWDR_CERT_BASE64`, `APPLE_APNS_KEY_ID`, `APPLE_APNS_PRIVATE_KEY_BASE64`, `APPLE_APNS_TOPIC`, `APPLE_APNS_ENVIRONMENT` |
| Google Wallet | `GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64`, `GOOGLE_WALLET_CLASS_SUFFIX` |
| Email | `RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EMAIL_MODE` |
| Storage | `STORAGE_BACKEND`, `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` |
| Stripe | `STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_TRIAL_DAYS`, `STRIPE_GRACE_DAYS`, `STRIPE_AUTOMATIC_TAX`, `STRIPE_WELCOME_PROMO_CODE_ID`, `STRIPE_PORTAL_CONFIGURATION_ID`, `STRIPE_PRICE_{STARTER,GROWTH,PRO,ELITE}_{MONTHLY,ANNUAL}` (8 IDs) |
| Rate limiting | `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (optional; DB fallback) |
| Observability | `SENTRY_DSN`, `SENTRY_ENVIRONMENT` |
| Dev adapters | `WALLETS_MODE=mock|live`, `EMAIL_MODE`, `STORAGE_BACKEND`, `APPLE_WALLET_ENABLED=false` (flip to `true` when Apple is provisioned) |

`SESSION_SECRET` and `PASS_TOKEN_SECRET` must each be 32+ random bytes
(`openssl rand -base64 48`). Rotating `PASS_TOKEN_SECRET` invalidates existing passes.

---

## 6. Domain / DNS / Linode setup

DNS is already set (Cloudflare, DNS-only / grey cloud):
```
punchy.chicle.ca.   CNAME  linode.chicle.ca.
linode.chicle.ca.   A      172.105.11.34
app.chicle.ca.      A      172.105.11.34   (Studio, unchanged)
```
Both hostnames hit the same `chicle-nginx` on the Linode; nginx routes by `server_name`.

1. **TLS**: the nginx cert currently covers only `app.chicle.ca`. Add one for
   `punchy.chicle.ca` on the Linode (or extend the existing LE cert to both names):
   ```
   certbot certonly --nginx -d punchy.chicle.ca
   ```
   Then use the paths in `deploy/linode/nginx-punchy.conf`.
2. **nginx**: `deploy.sh` runs `deploy/linode/setup.py`, which idempotently adds the
   `server_name punchy.chicle.ca` block (proxy to `http://punchy:3001`) and the `/punchy` 301
   inside the existing app.chicle.ca block, with `.bak-*` backups and a fresh inode.
   `deploy/linode/nginx-punchy.conf` documents the exact snippets. It validates with
   `nginx -t`. Check `curl -I https://app.chicle.ca/punchy/fr/pricing` →
   `301 https://punchy.chicle.ca/fr/pricing`.
3. **env**: `deploy.sh` runs `init-env.sh` once, which creates `/opt/chicle/punchy/.env`
   (0600) with generated `SESSION_SECRET`, `PASS_TOKEN_SECRET`, `CRON_SECRET`,
   `PUNCHY_DB_PASSWORD` and matching DB URLs — no hand-editing needed for first boot.
   Add `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PUBLISHABLE_KEY`,
   `STRIPE_WELCOME_PROMO_CODE_ID` and the eight `STRIPE_PRICE_*` IDs later when billing
   goes live. `PUBLIC_BASE_URL`, `PUNCHY_HOST`, `APP_CHICLE_HOST` defaults are already correct.
   BOTH `DATABASE_URL` and `DIRECT_URL` point at
   `postgresql://punchy:***@punchy-db:5432/punchy?schema=public` (literal password)
   (the `punchy-db` Postgres container added by setup.py; the Linode's existing
   `chicle-mariadb` is for Studio and is not used). Never commit `.env`.
4. **compose**: `setup.py` adds the `punchy` service (also in
   `deploy/linode/docker-compose.snippet.yml`) to `/opt/chicle/docker-compose.yml` — same
   compose project as `chicle-nginx`, so nginx resolves `punchy` on the shared network;
   no host port is published.
5. **cron**: install `deploy/linode/cron.txt` via `crontab -e`; `cron.sh` reads `CRON_SECRET`
   from the same `.env` and calls `/api/cron/subscriptions`. The handler rejects any request
   without `Authorization: Bearer $CRON_SECRET`.
6. **deploy**: run `deploy/linode/deploy.sh` on the Linode (see §11). Then verify `/`, `/fr`,
   `/es`, `/sitemap.xml`, `/robots.txt`, `/manifest.webmanifest`, `/api/stripe/webhook`
   (expect 400 without a signature), and the canonical/hreflang tags in `<head>`.

---

## 7. Apple Developer setup — COMING SOON (deferred)

Apple Wallet is intentionally **"coming soon"** for launch: no Apple Developer account,
Pass Type ID certificate or APNs key is required to ship. The card page shows a translated
"Coming soon" badge, `/api/wallet/download?wallet=APPLE` returns `503 APPLE_WALLET_COMING_SOON`,
and Google Wallet + the web fallback card are the supported paths. All Apple code already
exists (pass builder, `.lproj`, PassKit web service, APNs push); when the account is ready,
complete the steps below and set `APPLE_WALLET_ENABLED=true` in `/opt/chicle/punchy/.env` — no code change needed.


1. Apple Developer Program → Certificates, Identifiers & Profiles → **Pass Type IDs**:
   create `pass.ca.chicle.punchy.loyalty` (this is `APPLE_PASS_TYPE_IDENTIFIER` and
   `APPLE_APNS_TOPIC`). Note the **Team ID** (`APPLE_TEAM_IDENTIFIER`).
2. Create a **Pass Type ID certificate** for it, download the `.p12`, and download the
   **Apple WWDR (G4) certificate**. `passkit-generator` needs PEM cert/key + WWDR:
   ```bash
   openssl pkcs12 -in pass.p12 -clcerts -nokeys -out signer-cert.pem
   openssl pkcs12 -in pass.p12 -nocerts -nodes  -out signer-key.pem
   base64 -w0 signer-cert.pem   # -> APPLE_PASS_SIGNER_CERT_BASE64
   base64 -w0 signer-key.pem    # -> APPLE_PASS_SIGNER_KEY_BASE64
   base64 -w0 AppleWWDRCA.cer   # -> APPLE_WWDR_CERT_BASE64 (convert DER to PEM first)
   ```
3. Keys → create an **APNs Auth Key** (.p8), note its Key ID; base64 it into
   `APPLE_APNS_PRIVATE_KEY_BASE64`. Use `APPLE_APNS_ENVIRONMENT=sandbox` for dev builds.
4. Set `WALLETS_MODE=live` and all Apple vars. The first issued pass will contain
   `webServiceURL = https://punchy.chicle.ca/api/passkit/v1` — verify with
   `curl /api/wallet/download?... | jq .webServiceURL` (mock) or unzip the `.pkpass`.
5. PassKit web service endpoints under `/api/passkit/v1`:
   `POST/DELETE /devices/{deviceId}/registrations/{passType}/{serial}`,
   `GET /devices/{deviceId}/registrations/{passType}?passesUpdatedSince=`,
   `GET /passes/{passType}/{serial}` (requires `Authorization: ApplePass <token>`), `POST /log`.
   After a scan, `pushApplePass()` sends a silent APNs push to registered devices; Apple then
   calls the GET endpoint to fetch the rebuilt pass. Localized text lives in
   `en.lproj`, `fr.lproj`, `es.lproj` → `pass.strings`.

---

## 8. Google Wallet setup

1. [Google Pay & Wallet Console](https://pay.google.com/business/console) → create an issuer
   account, note the **Issuer ID**, enable the **Wallet Objects API** in the linked GCP project.
2. Create a **service account** with a JSON key; grant it access in the Wallet Console.
   An OAuth *installed app* `client_secret_*.json` (like the one downloaded for project
   `chiclestudio`) is NOT enough: the "Add to Google Wallet" save link is a JWT that must be
   signed with the service account's RS256 private key. Turn the key into env values with:
   ```
   npm run wallet:credentials -- /path/to/service-account.json <issuerId>
   ```
   (writes `GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64`,
   `GOOGLE_WALLET_ISSUER_ID` to `.env.local`, 0600; on the Linode pass
   `/opt/chicle/punchy/.env` as the third argument, then recreate the `punchy` container).
3. Allowed origins = `punchy.chicle.ca` (derived automatically from `PUBLIC_BASE_URL`).
4. `buildGoogleSaveUrl()` signs the `savetowallet` JWT (RS256) with the service key and
   redirects to `https://pay.google.com/gp/v/save/<jwt>`. `updateGoogleObject()` PATCHes the
   `loyaltyObject` after every scan (Google has no push).
5. Test mode allows a limited set of test users; request **publishing access** before going live.
6. `GOOGLE_WALLET_CLASS_SUFFIX` forms the Loyalty Class id: `<issuerId>.<suffix>`.

### If key creation is blocked (`iam.managed.disableServiceAccountKeyCreation`)

Google's Wallet REST API and the `savetowallet` JWT require a service-account signing
identity. Your organization's "Secure by Default" org policy blocks creating SA *keys*,
so the OAuth installed-app client cannot substitute. Three ways forward, best first:

1. **Org policy exception (least engineering work).** An Org Policy Administrator can
   allow the constraint for just this project (smallest blast radius) or org-wide:
   ```
   # project-scoped override
   cat > allow-wallet-key.yaml <<'EOF'
   constraint: constraints/iam.managed.disableServiceAccountKeyCreation
   booleanPolicy:
     enforced: false
   EOF
   gcloud org-policies set-policy allow-wallet-key.yaml --project=PROJECT_ID
   # or org-wide: gcloud org-policies disable-enforce constraints/iam.managed.disableServiceAccountKeyCreation --organization=ORG_ID
   ```
   Then create the SA key as above and run `npm run wallet:credentials`.

2. **Different GCP organization.** Create the service account/key in a project outside
   the enforcing organization (e.g. a project on a standalone Google account), enable
   the Wallet Objects API there, and authorize that service account email in the
   Google Pay & Wallet Console for your issuer. Then use option 1's env vars.

3. **Keyless Workload Identity Federation + service account impersonation.** This is the
   "more secure alternative" the error message recommends, and Punchy supports it
   (`GOOGLE_WALLET_AUTH=impersonated`). No SA key is ever created:
   - Create a Workload Identity Pool + OIDC provider for your deployment identity,
     enable the IAM Credentials API, and grant the WIF principal
     `roles/iam.workloadIdentityUser` plus `roles/iam.serviceAccountTokenCreator` on the
     Wallet service account (the latter lets it call IAM `signBlob`).
   - Download the **external_account** credential config JSON (not a key).
   - Configure:
     ```
     npm run wallet:credentials -- /path/to/wif-config.json <issuerId> /opt/chicle/punchy/.env <wallet-sa@...iam.gserviceaccount.com>
     ```
     This sets `GOOGLE_WALLET_AUTH=impersonated`,
     `GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64`
     (or `GOOGLE_APPLICATION_CREDENTIALS` pointing at the config) and the issuer ID.
   - `buildGoogleSaveUrl()` signs the JWT through IAM `signBlob` and
     `updateGoogleObject()` calls the REST API with the impersonated token.
   - Set `WALLETS_MODE=live` and recreate the container.

Until one of these is done, `walletAvailability().google` stays false and the card page
shows the translated "coming soon" state; the QR + web card remain fully functional.

---

## 8b. Phase 2 features

| Feature | Where | Plan gate |
|---|---|---|
| Multiple locations | `/dashboard/locations`, `/api/locations` (GET owner/staff, POST/PATCH/DELETE owner) | all plans |
| Proximity / geofence | `POST /api/proximity/check?k=...` with `{lat,lng,serialNumber}`; `src/lib/geo.ts` (haversine) | `proximityMessages` (Growth+) |
| Push & email promos | `/dashboard/messages`, `POST /api/messages`; `addGoogleWalletMessage()` uses Google's `addMessage` endpoint, Apple passes get an APNs refresh | `pushMessagesPerMonth` (Growth 1/mo, Pro unlimited) |
| Per-language delivery | `src/lib/messages.ts` picks customer `preferredLocale` then business default then `en`; `MessageDelivery` records the language actually used | — |
| CSV export | `GET /api/export/customers?lang=fr`, `GET /api/export/transactions?lang=es` | `dataExport` (Pro/trial) |
| Branded receipts | `sendReceiptEmail()` on every successful scan, in the customer's language | — |

Marketing audience is **only** customers with `marketingConsent=true` (CASL); unsubscribe sets it
false. Email promos always carry the unsubscribe link. Scans accept an optional `locationId` and
store it on the transaction; the staff scanner lets staff pick a location. Migration:
`20261221215648_phase2_messages_locations`. Phase 3 (automated birthday/win-back campaigns,
SMS, API keys, NFC) is still on the roadmap and labeled "coming soon".

---

## 8c. Phase 3 features (and Racha-inspired additions)

Racha (racha.me) is a competing Spanish-language digital stamp-card product, not an
integration target — it exposes no public API. Four of its ideas were worth borrowing:

| Borrowed idea | Implementation |
|---|---|
| Card starts with a free stamp | `Card.rules.welcomeStamps`; `issuePass()` writes an auditable `welcome:<serial>` STAMP transaction |
| Owner-chosen cooldown (1h–24h) | `Card.rules.cooldownMinutes` feeding `applyAction()` (clamped 20s–24h) |
| 6-digit counter lookup | `shortCodeFor(serial)` HMAC-derived, printed on the web card; `/api/scan` resolves it (also accepts phone-free manual serials) |
| Segmented promos | `/api/messages` `segment`: ALL, NEAR_REWARD (one stamp away), WIN_BACK (30 days) |

Phase 3 itself:
- **Automated messages** — `/dashboard/automations` + `Automation` model, types
  `BIRTHDAY`, `WIN_BACK`, `NEAR_REWARD`, with per-locale bodies, enable switch and
  `delayDays`. `/api/cron/automations` (CRON_SECRET) runs the daily sweep via
  `deploy/linode/cron.sh`; `src/lib/automation.ts` holds pure eligibility rules.
  Only consenting customers are targeted (CASL); deliveries record the language used.
  Gate: `canAutomate()` = comped or `automatedMessages` cap.
- **NFC self-tap** — `/t/<slug>` redirects to the join page with `src=NFC_TAG`, and the
  join form records `consentSource=NFC_TAG`. The designer Share tab shows the tag link.
- **Not built, per your earlier decision**: Twilio SMS and API keys/webhooks ("I don't want
  to get into SMS and API"). Say the word if you want that reversed.

Migration: `20261221221847_phase3_automations`.

---

## 8d. Admin shell, pass layout and notifications

- Dashboard is a **Voler-style admin layout** (`DashboardShell`): fixed left sidebar with
  grouped nav + icons, top bar with language switcher and sign-out, content column with stat
  cards and charts. The earlier bottom dock was removed. Sidebar label "Promos" replaces
  "Messages" in all locales.
- **Real push notifications**: `addGoogleWalletMessage()` uses `TEXT_AND_NOTIFY` (not `TEXT`,
  which only adds a message to the pass details). Google caps these at 3 per pass per 24h, so
  a quota error falls back to `TEXT`; a 404 means no Wallet object exists for that serial and
  is ignored. Stamp scans also PATCH with `notifyPreference: notifyOnUpdate`.
- **Android pass layout** (`buildGoogleLoyaltyObject`): `programLogo` comes from the card logo,
  `heroImage` from a separate `design.heroImageUrl` (falls back to the logo), the QR's
  `alternateText` and a "Card code" text module show the 6-digit short code, and a "Stamps"
  text module renders progress as a row of marks (`●●●○○○… 3/10`). Reward/terms text modules
  come from the designer **Texts** tab; the bottom link comes from `design.linkUrl` (designer
  **Design** tab → "Website link on the pass"). `accountId` is the member ID.
- **Suggested terms**: designer **Texts** tab has "Use suggested terms" (EN/FR), and new
  cards created through onboarding get localized default terms.

---

## 9. Stripe setup

### Products and prices
```bash
# TEST MODE FIRST: use sk_test_...
npm run stripe:seed
```
The script is idempotent (searches products by `metadata.punchy_plan` and reuses prices).
It creates four products, monthly and annual (10× monthly = 2 months free) CAD prices:

| Plan | Monthly | Annual | Key limits |
| --- | --- | --- | --- |
| Starter | CA$12 | CA$120 | 1 card, 100 customers, custom design, analytics, staff passwords |
| Growth | CA$24 | CA$240 | 2 cards, unlimited customers, proximity messages |
| Pro | CA$42 | CA$420 | 3 cards, collection fields, unlimited push, export, hide "Powered by", remote rewards |
| Elite | CA$89 | CA$890 | 10 cards, automated messages, SMS option, API access |

It also creates the "10% off 3 months" coupon + `WELCOME10` promotion code. Paste the eight
`STRIPE_PRICE_*` IDs and `STRIPE_WELCOME_PROMO_CODE_ID` into `.env.local` / `/opt/chicle/punchy/.env`. Never
hardcode price IDs in code — `src/lib/plans.ts` reads them from env.

### Trial and billing
- Signup creates a Stripe **Customer** (no card) and a local `TRIALING` subscription with
  `trialEndsAt = now + 7 days`. `entitlements()` grants **Pro-level** access during the trial.
- Dashboard shows a persistent translated "X days left in your trial" banner + Subscribe.
- Checkout uses `payment_method_collection: 'if_required'`,
  `subscription_data.trial_settings.end_behavior.missing_payment_method = 'cancel'`,
  `automatic_tax.enabled = true`, `locale` from the owner's language, and
  `subscription_data.trial_end = original trialEndsAt` so the trial **does not restart**.
- Webhook: `https://punchy.chicle.ca/api/stripe/webhook`, signature verified, event IDs stored
  in `ProcessedStripeEvent` for idempotency. Handles `checkout.session.completed`,
  `customer.subscription.created/updated/deleted/trial_will_end`, `invoice.paid`,
  `invoice.payment_failed`. `trial_will_end` emails the owner in their saved language.
- State machine: `TRIALING → ACTIVE → PAST_DUE (7-day grace, warning email) → EXPIRED/CANCELED`.
  Expired = read-only: existing wallet cards still show, rewarding is blocked, owner sees a
  reactivate prompt. No data is ever deleted.
- Customer Portal (`/api/stripe/portal`) handles upgrades, downgrades, invoices, payment method
  and cancellation. Stripe Checkout/Portal get `locale` = `en`/`fr`/`es`.
- Stripe Tax must be enabled with a Canadian GST/HST/PST registration in the Stripe dashboard
  (owner action). Prices are shown in CAD with taxes noted.

### Webhook testing locally
```bash
stripe login
stripe listen --forward-to localhost:3000/punchy/api/stripe/webhook   # direct internal path
# or, with the host contract:
stripe listen --forward-to localhost:3000/api/stripe/webhook --headers Host:punchy.chicle.ca
# copy the printed whsec_... into STRIPE_WEBHOOK_SECRET
stripe trigger customer.subscription.trial_will_end
stripe trigger invoice.payment_failed
stripe trigger checkout.session.completed
```
The handler records every event id; replaying the same event returns `duplicate: true` and does
nothing. Test cards: `4242 4242 4242 4242` (success), `4000 0000 0000 0341` (fails).

### Switching to live mode — checklist
1. Complete Stripe account activation + Tax registrations in live mode.
2. `npm run stripe:seed` with a `sk_live_...` key and `STRIPE_ALLOW_LIVE_SEED=1` (the script
   refuses live keys without that explicit flag).
3. Replace **all** `STRIPE_PRICE_*` IDs, `STRIPE_WELCOME_PROMO_CODE_ID`, `STRIPE_SECRET_KEY`,
   `STRIPE_PUBLISHABLE_KEY` in `/opt/chicle/punchy/.env` on the Linode.
4. Create a **new live webhook endpoint** with the same events; put the new `whsec_...` in
   `STRIPE_WEBHOOK_SECRET`. Delete/disable the test endpoint.
5. Configure the Customer Portal in live mode; set `STRIPE_PORTAL_CONFIGURATION_ID` if used.
6. Verify a real CA$ charge, a trial end, a failed payment + grace, and a cancellation on a test
   business before onboarding customers. Never reuse test price IDs in live mode.

---

## 10. Compliance (Canada)

- **CASL**: marketing consent checkbox is unchecked by default on the join form; we store
  `consentTimestamp`, `consentSource` and the consent text. Every marketing email includes an
  unsubscribe link (`/api/privacy/unsubscribe?token=...`).
- **PIPEDA**: privacy policy and terms in all three languages; export
  (`/api/privacy/export?token=...`) and deletion (`POST /api/privacy/delete`) endpoints;
  deletion anonymizes personal fields while keeping anonymous transaction totals.
- **Data location**: documented in the privacy policy — PostgreSQL region from your Neon/Supabase
  project (prefer `ca-central-1`), Stripe for payments, Resend for email. State the actual region
  in your deployment doc before launch.
- **Quebec / French**: fr-CA is a full first-class experience (customer pages, dashboard,
  emails, wallet strings, poster PDF, terms). `npm run i18n:check` fails CI on any missing key.
- Prices are CAD with GST/HST/PST noted and calculated by Stripe Tax.

---

## 11. Deployment on the Linode

The code lives in a separate folder on the box you already run Studio on: `/opt/chicle/punchy`.

```bash
# local / CI
npm run verify

# ON the Linode (needs SSH; port 22 was filtered from the agent's network)
cd /opt/chicle
# place the repo at ./punchy and the env at ./punchy/.env, then:
bash /opt/chicle/punchy/deploy/linode/deploy.sh
```
`deploy.sh` runs `setup.py` (idempotent nginx + compose edits with backups), validates the
nginx config, builds/restarts the `punchy` container, runs `prisma migrate deploy`, reloads
nginx, then curls the health checks. The container is built from
`deploy/linode/Dockerfile` with `npm run start -- -p 3001`. Roll back by
`docker compose up -d --force-recreate punchy` on the previous image tag.

Post-deploy checks: `/`, `/fr`, `/es`, `canonical`/`hreflang` tags, sitemap, robots, manifest,
`Host: punchy.chicle.ca` rewrite, `app.chicle.ca/punchy/*` 301, webhook 400 without signature,
Cron endpoint 401 without `CRON_SECRET`.

---

## 12. Roadmap

- **Phase 2**: push messages in each customer's language, geofence proximity messages, CSV
  export, multiple locations UI, branded email receipts.
- **Phase 3**: automated birthday/win-back messages, Twilio SMS, API keys + webhooks, NFC tags.

The Prisma schema already carries `Location`, `Message`, `Reward` and `AuditLog` for those phases.

`TESTING.md` contains the manual QA script in EN/FR.
