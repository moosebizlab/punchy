#!/usr/bin/env bash
set -euo pipefail
set -a
. /opt/chicle/punchy/.env
set +a
curl -fsS --max-time 30 \
  -H "Authorization: Bearer ${CRON_SECRET:?CRON_SECRET missing}" \
  https://punchy.chicle.ca/api/cron/subscriptions
