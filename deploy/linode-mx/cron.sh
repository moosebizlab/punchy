#!/usr/bin/env bash
# Daily subscription/trial sweep for the MEXICAN Punchy instance.
# Only CRON_SECRET is read (safe against other .env values with shell metacharacters).
set -euo pipefail
ENV_FILE=/opt/chicle/punchy-mx/.env
CRON_SECRET=$(grep -m1 '^CRON_SECRET=' "$ENV_FILE" | cut -d= -f2- | tr -d '\r\n' | tr -d '"' | tr -d "'")
test -n "${CRON_SECRET:-}" || { echo "CRON_SECRET missing"; exit 1; }
curl -fsS --max-time 30 \
  -H "Authorization: Bearer $CRON_SECRET" \
  https://punchy.kormexai.com/api/cron/subscriptions
curl -fsS --max-time 60 \
  -H "Authorization: Bearer $CRON_SECRET" \
  https://punchy.kormexai.com/api/cron/automations
