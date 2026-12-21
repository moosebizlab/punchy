#!/usr/bin/env bash
# Run ON the Linode as root. Punchy lives in its own folder at /opt/chicle/punchy
# (separate from the Laravel tree) and is served by the same chicle-nginx.
set -euo pipefail
cd /opt/chicle

echo "== 1. source tree =="
# Copy the repo to /opt/chicle/punchy (rsync excludes build artefacts and secrets
# except .env, which you place there yourself from .env.example).
if [ ! -d ./punchy ]; then
  echo "Place the punchy repo at /opt/chicle/punchy first (git clone or rsync), then rerun."
  exit 1
fi
test -f ./punchy/.env || { echo "Missing /opt/chicle/punchy/.env"; exit 1; }

echo "== 2. database migrations =="
docker compose exec -T punchy npx prisma migrate deploy || true

echo "== 3. build + start Punchy =="
docker compose up -d --build punchy

echo "== 4. nginx config =="
docker compose exec -T nginx nginx -t
docker compose up -d nginx

echo "== 5. health =="
sleep 5
docker compose ps punchy
curl -fsS -o /dev/null -w 'punchy container: %{http_code}\n' -H 'Host: punchy.chicle.ca' http://punchy:3001/ || true
curl -k -fsS -o /dev/null -w 'public host: %{http_code}\n' https://punchy.chicle.ca/
