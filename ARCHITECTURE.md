# Punchy — architecture plan, environment inventory and accounts

Status: written after Phases 1–3 were built, deployed and reviewed. This document
describes the system as it actually stands, including deliberate deviations from the
original brief. No code changes accompany this document.

- Repo: `/home/chicle/punchy` → `https://github.com/moosebizlab/punchy` (branch `master`)
- Live: `https://punchy.chicle.ca` · canonical domain · deployed on the existing Linode
- Companion docs: `README.md` (setup/deploy), `TESTING.md` (QA scripts), `.env.example`

---

## 1. Architecture plan

### Hosting and domains (deviation from the original brief: Linode, not Vercel)

The brief said "code lives in the existing app.chicle.ca project, inside a route group/folder
served at app.chicle.ca/punchy" and "deployed on Vercel". You later directed:
"I already pay a Linode for app.chicle.ca can we implement in a separate folder
app.chicle.ca/punchy". Resolution:

- Punchy is a **standalone Next.js 16 App Router + TypeScript + Tailwind 4** app in
  `/home/chicle/punchy`, deployed to `/opt/chicle/punchy` on the Linode
  (172.105.11.34). The Laravel/Inertia app at `app.chicle.ca` was never modified
  (`chicle-src` clean at `7a974d7e`).
- Inside the Next app, ALL routes live under `src/app/punchy/*`. There is no global
  `basePath`. `src/middleware.ts` rewrites requests whose host is `punchy.chicle.ca`
  to `/punchy/<locale>/*` (API paths to `/punchy/api/*`), and 301-redirects
  `app.chicle.ca/punchy/*` to the canonical `https://punchy.chicle.ca/*`.
- Canonical URL, sitemap, robots, hreflang and every absolute URL (join links, QR
  payloads, Apple `webServiceURL`, Google origins, Stripe return URLs, webhook
  endpoint, emails) come from one variable: `PUBLIC_BASE_URL=https://punchy.chicle.ca`.
  The request host is never used.
- Cookies are host-only (`punchy_owner_session`, `punchy_staff_session`,
  `punchy_csrf`, `punchy_locale`) — no `Domain=` attribute.
- DNS: `punchy.chicle.ca` CNAME → `linode.chicle.ca` (A → 172.105.11.34), DNS-only
  (`proxied: false`, TTL 1). Both hostnames terminate on `chicle-nginx`; the
  `nginx-punchy.conf` server block proxies to `http://punchy:3001`.
- Deploy kit in `deploy/linode/`: Dockerfile, compose snippet, `setup.py`
  (idempotent nginx + compose edits with `.bak-*` backups), `deploy.sh`, `cron.sh`,
  `cron.txt`. Postgres runs as the `punchy-db` container; uploads and ADC are bind
  mounts so they survive container recreation.

### Application layers

| Layer | Implementation |
|---|---|
| Routing | Next.js App Router, `src/app/punchy/[locale]/...` + `src/app/punchy/api/...` |
| i18n | next-intl message catalogs `messages/{en,fr,es}.json` (558 keys each), `scripts/check-i18n.mjs` fails CI on missing keys, URL prefixes `/fr`, `/es`, `LocaleSwitcher`, saved preference → Accept-Language fallback |
| Data | Prisma 6 / Postgres, 4 migrations, every row scoped by `businessId` |
| Auth | Owner: email+password (scrypt) or Google OAuth; Staff: hashed PIN + signed session |
| Security | CSRF double-submit + origin check, zod validation, rate limiting (DB bucket, optional Upstash), signed pass auth tokens (HMAC), audit logs for reward actions |
| Reward writes | `src/lib/rewards-db.ts`: Serializable transaction, idempotency key with unique constraint + P2002 handling, P2034/deadlock retry (3 attempts), cooldown, audit row, best-effort wallet notify outside the transaction |
| Observability | structured JSON logger (`src/lib/logger.ts`), optional Sentry via `instrumentation.ts` |
| Background jobs | `cron.sh` (daily) → `/api/cron/subscriptions` and `/api/cron/automations` with `CRON_SECRET` |

### Data model

`Business` (defaultLocale, brandColor, logoUrl, trialEndsAt, readOnly),
`User`, `StaffMember`, `Location` (lat/lng, geofenceRadiusM), `Card` (design Json,
rules Json, texts relation), `CardText` (localized reward/terms/header),
`Customer` (preferredLocale, marketingConsent + timestamp + source, unsubscribeToken,
birthday), `Pass` (walletType, serialNumber, authTokenHash, Google/Apple ids),
`DeviceRegistration`, `Transaction` (type, amount, balanceAfter, staffId, locationId,
idempotencyKey, voidedBy), `Reward`, `Message` (channel, localizedBodies, status,
locationId, radiusM, sentCount), `MessageDelivery` (locale actually used),
`Automation` (BIRTHDAY / WIN_BACK / NEAR_REWARD), `Subscription` (mirrors Stripe,
`comped` flag), `AuditLog`, `ProcessedStripeEvent`, `IdempotencyKey`,
`RateLimitBucket`, `PassServiceLog`.

### Card types and rules

STAMP (stampsRequired, resets on REDEEM), POINTS (pointsPerVisit, rewardTiers),
MEMBERSHIP (static member ID, tier, expiry). Rules also carry optional
`collectPhone`, `collectBirthday`, `stampIcon`, `welcomeStamps`, `cooldownMinutes`.

### Wallet integrations

- **Google Wallet — LIVE, keyless.** Your org policy
  `iam.managed.disableServiceAccountKeyCreation` blocks service-account keys, so
  `GOOGLE_WALLET_AUTH=impersonated`: ADC (`authorized_user` from
  `gcloud auth application-default login`) → `Impersonated` → IAM `signBlob` for the
  `savetowallet` JWT and `generateAccessToken` for REST calls. Issuer ID
  `3388000000023260233` ("Punchy by Chicle.CA"). `ensureGooglePass()` creates the
  loyaltyClass once and upserts the loyaltyObject; `addMessage()` uses
  `TEXT_AND_NOTIFY` for real pushes (3/pass/24h quota → `TEXT` fallback); stamp
  PATCHes use `notifyPreference: notifyOnUpdate`.
- **Apple Wallet — "coming soon".** `APPLE_WALLET_ENABLED=false` gates the download
  endpoint (503) and the card UI. All Apple code is present: `passkit-generator`
  builder, `.lproj` localization, PassKit web service (register/unregister/updates),
  APNs push via `apns2` (empty payload). Provisioning the Apple Developer account,
  Pass Type ID cert and APNs key makes it a flag flip.
- **Web fallback card** is always available and always works.

### Billing

Stripe Checkout + Customer Portal, MXN + IVA 16%, Stripe Tax, 7-day trial with no card,
`entitlements()` as the single server-side authority (trial = PRO caps, comped =
active forever, expired/past-due = read-only), webhooks with signature verification
and `ProcessedStripeEvent` idempotency, welcome promo via Coupons/Promotion Codes,
`npm run stripe:seed` creates products/prices. Phase 1–3 code is test-mode compliant;
no live keys are configured. Your own account is comped PRO with no charges ever.

### Phase status

| Phase | Scope | Status |
|---|---|---|
| 1 | Landing es-MX, signup/login, onboarding + live preview, designer + join + QR poster PDF, wallets, staff PWA scanner, dashboard/analytics, Stripe trial/billing | Built, deployed, verified |
| 2 | Localized push/email promos, geofence proximity, CSV export, multiple locations, branded receipts | Built, deployed, verified |
| 3 | Automated birthday/win-back/near-reward, NFC tap links; plus borrowed ideas (welcome stamp, configurable cooldown, 6-digit short code, audited segments, hero/logo/link on the Android pass, suggested terms) | Built, deployed, verified |
| 3 (excluded) | Twilio SMS, API keys + webhooks | **Not built** — your instruction: "I don't want to get into SMS and API" |

Verification: 59 tests, `npm run verify` (i18n parity + typecheck + tests + build),
Postgres integration suite (idempotency, cooldown, tenant isolation, audit, redeem,
void), 26/26 live HTTP smoke, Hallmark sloplint 0 FAIL.

---

## 2. Environment variables (complete inventory, from `.env.example`)

### Core / domains
| Variable | Purpose | Example |
|---|---|---|
| `PUBLIC_BASE_URL` | Single source of every absolute URL | `https://punchy.chicle.ca` |
| `PUNCHY_HOST` | Public hostname for middleware rewrite | `punchy.chicle.ca` |
| `APP_CHICLE_HOST` | Studio hostname for the canonical 301 | `app.chicle.ca` |
| `NODE_ENV` | dev/production | `development` |
| `SESSION_SECRET` | Signs owner/staff session JWTs (32+ random bytes) | `openssl rand -base64 48` |
| `PASS_TOKEN_SECRET` | Signs pass auth tokens, web-card keys, 6-digit short codes | separate long secret |
| `CRON_SECRET` | Bearer token for both cron endpoints | long secret |
| `LOG_LEVEL` | Structured logger level | `info` |

### Database
| Variable | Purpose |
|---|---|
| `DATABASE_URL` | Prisma connection (on Linode: `postgresql://punchy:***@punchy-db:5432/punchy?schema=public`) |
| `DIRECT_URL` | Non-pooled connection for migrations |
| `PUNCHY_DB_PASSWORD` | Password for the `punchy-db` Postgres container |

### Owner Google sign-in
`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`,
`GOOGLE_REDIRECT_URI=https://punchy.chicle.ca/api/auth/google/callback`.

### Apple Wallet (future)
`APPLE_PASS_TYPE_IDENTIFIER`, `APPLE_TEAM_IDENTIFIER`, `APPLE_ORGANIZATION_NAME`,
`APPLE_PASS_CERT_P12_BASE64`, `APPLE_PASS_CERT_PASSWORD`,
`APPLE_PASS_SIGNER_CERT_BASE64`, `APPLE_PASS_SIGNER_KEY_BASE64`,
`APPLE_WWDR_CERT_BASE64`, `APPLE_APNS_KEY_ID`, `APPLE_APNS_PRIVATE_KEY_BASE64`,
`APPLE_APNS_TOPIC`, `APPLE_APNS_ENVIRONMENT`, `APPLE_WALLET_ENABLED`.

### Google Wallet
`GOOGLE_WALLET_ISSUER_ID`, `GOOGLE_WALLET_AUTH` (`key` \| `impersonated`),
`GOOGLE_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_SERVICE_ACCOUNT_PRIVATE_KEY_BASE64` (key mode),
`GOOGLE_WALLET_SERVICE_ACCOUNT_EMAIL`, `GOOGLE_EXTERNAL_ACCOUNT_JSON_BASE64`,
`GOOGLE_APPLICATION_CREDENTIALS` (impersonated mode), `GOOGLE_WALLET_CLASS_SUFFIX`.

### Email (Resend)
`RESEND_API_KEY`, `EMAIL_FROM`, `EMAIL_REPLY_TO`, `EMAIL_MODE` (`log` \| `live`).

### Logo / hero storage
`STORAGE_BACKEND` (`local` \| `s3`), `S3_BUCKET`, `S3_REGION`, `S3_ENDPOINT`,
`S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL`.

### Stripe
`STRIPE_SECRET_KEY`, `STRIPE_PUBLISHABLE_KEY`, `STRIPE_WEBHOOK_SECRET`,
`STRIPE_TRIAL_DAYS=7`, `STRIPE_GRACE_DAYS=7`, `STRIPE_AUTOMATIC_TAX=true`,
`STRIPE_WELCOME_PROMO_CODE_ID`, `STRIPE_PORTAL_CONFIGURATION_ID`, and the eight
price ids from `npm run stripe:seed` (never invent these):
`STRIPE_PRICE_STARTER_MONTHLY`, `STRIPE_PRICE_STARTER_ANNUAL`,
`STRIPE_PRICE_GROWTH_MONTHLY`, `STRIPE_PRICE_GROWTH_ANNUAL`,
`STRIPE_PRICE_PRO_MONTHLY`, `STRIPE_PRICE_PRO_ANNUAL`,
`STRIPE_PRICE_ELITE_MONTHLY`, `STRIPE_PRICE_ELITE_ANNUAL`.

### Rate limiting, observability, dev switches
`UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN` (optional; DB fallback),
`SENTRY_DSN`, `SENTRY_ENVIRONMENT`, `WALLETS_MODE` (`mock` \| `live`).

Rule: secrets live 0600 in `/opt/chicle/punchy/.env` on the Linode and in
`.env.local` locally; never in the repo, crontab or chat. `cron.sh` reads only
`CRON_SECRET` from the env file (safe against metacharacters in other values).

---

## 3. Accounts to create (and current status)

| Account | Needed for | Status |
|---|---|---|
| Google Cloud project `chiclestudio` + Pay & Wallet Console | Wallet Objects API, issuer ID, ADC/WIF | **Done**; Wallet REST API access granted; publishing access still pending Google's 2–3 day approval |
| Apple Developer Program + Pass Type ID cert + APNs key | Apple Wallet passes and pushes | **Not provisioned** (intentional "coming soon") |
| Stripe (test mode, then live) | Billing, Checkout, Portal, Tax, coupons | Code + seed script ready; no live keys; test-mode checklist + Stripe CLI webhook instructions in README |
| Resend | Transactional/marketing email | **Not provisioned**; `EMAIL_MODE=log` |
| Postgres (Supabase/Neon) | Primary database | **Replaced** by the `punchy-db` container on the Linode — you already pay for that host; no extra account |
| Vercel | Hosting | **Replaced** by the Linode, per your direction |
| S3-compatible bucket / Supabase Storage | Logo and hero images | Optional; local adapter + persistent bind mount in use |
| Upstash Redis | Distributed rate limits | Optional; DB-backed buckets in use |
| Sentry | Error tracking | Optional; `SENTRY_DSN` empty |

---

## 4. Assumptions and deliberate deviations

1. You own `chicle.ca` DNS in Cloudflare and can attach both hostnames to the Linode;
   DNS-only records are required because Cloudflare proxying previously produced 1016.
2. `PUBLIC_BASE_URL` is stable from the first issued pass (Apple bakes in
   `webServiceURL`), so it must never change after launch.
3. The only catalog is Mexican Spanish (es-MX); `npm run i18n:check` uses `locales[0]`
   as its reference. The `master` branch is the separate en/fr (CAD) instance.
4. Elite plan, SMS and API access are excluded at your explicit request. Comped
   accounts keep full access forever with no Stripe subscription.
5. The design uses the pink/cream chicle.ca palette and follows Hallmark anti-slop
   rules; the dashboard is a Voler-style sidebar admin (no bottom dock).
6. Google Wallet is live with keyless impersonation because your org policy blocks
   service-account key creation; real pushes require `TEXT_AND_NOTIFY` and the user
   having Wallet notifications enabled.
7. Marketing messages only reach customers with explicit, unchecked-by-default
   consent (CASL), always with an unsubscribe link; PIPEDA export/delete endpoints
   and trilingual legal pages exist; data resides in Canada on the Linode.
8. SMS (Twilio) and API keys/webhooks remain the only unbuilt items from the brief,
   awaiting an explicit reversal from you.
