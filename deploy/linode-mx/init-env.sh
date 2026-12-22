#!/usr/bin/env bash
# Idempotent first-boot .env for the Mexican instance. Generates secrets locally, never prints them.
set -euo pipefail
cd /opt/chicle/punchy-mx
if [ -f .env ]; then
  echo "env: /opt/chicle/punchy-mx/.env already exists (unchanged)"
  exit 0
fi
cp .env.example .env
rand() { openssl rand -base64 48 | tr -dc 'A-Za-z0-9' | head -c "$1"; }
DBPASS=$(rand 32)
sed -i "s|^SESSION_SECRET=.*|SESSION_SECRET=$(rand 48)|" .env
sed -i "s|^PASS_TOKEN_SECRET=.*|PASS_TOKEN_SECRET=$(rand 48)|" .env
sed -i "s|^CRON_SECRET=.*|CRON_SECRET=$(rand 32)|" .env
sed -i "s|^PUNCHY_DB_PASSWORD=.*|PUNCHY_DB_PASSWORD=$DBPASS|" .env
sed -i "s|^DATABASE_URL=.*|DATABASE_URL=postgresql://punchy:DBPASS_PLACEHOLDER@punchy-mx-db:5432/punchy?schema=public|" .env
sed -i "s|^DIRECT_URL=.*|DIRECT_URL=postgresql://punchy:DBPASS_PLACEHOLDER@punchy-mx-db:5432/punchy?schema=public|" .env
sed -i "s|DBPASS_PLACEHOLDER|$DBPASS|g" .env
printf 'PUNCHY_MX_DB_PASSWORD=%s\n' "$DBPASS" >> /opt/chicle/.env
chmod 600 .env
echo "env: created /opt/chicle/punchy-mx/.env with generated secrets (0600)"
