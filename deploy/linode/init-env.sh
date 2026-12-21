#!/usr/bin/env bash
# Idempotent first-boot .env for the Linode. Generates secrets locally, never prints them.
# Run ON the Linode as root (called by deploy.sh). Stripe keys can be added later.
set -euo pipefail
cd /opt/chicle/punchy
if [ -f .env ]; then
  echo "env: /opt/chicle/punchy/.env already exists (unchanged)"
  exit 0
fi
cp .env.example .env
rand() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "$1"; }
DBPASS=$(rand 32)
sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=$(rand 48)|" .env
sed -i "s|^PASS_TOKEN_SECRET=.*|PASS_TOKEN_SECRET=$(rand 48)|" .env
sed -i "s|^CRON_SECRET=.*|CRON_SECRET=$(rand 32)|" .env
sed -i "s|^PUNCHY_DB_PASSWORD=.*|PUNCHY_DB_PASSWORD=$DBPASS|" .env
sed -i "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://punchy:$DBPASS@punchy-db:5432/punchy?schema=public|" .env
sed -i "s|^DIRECT_URL=.*|DIRECT_URL=postgresql://punchy:$DBPASS@punchy-db:5432/punchy?schema=public|" .env
chmod 600 .env
echo "env: created /opt/chicle/punchy/.env with generated secrets (0600)"
echo "env: add Stripe keys + STRIPE_PRICE_* ids later when billing goes live"
