#!/usr/bin/env bash
# Run ON the Linode as root. Punchy lives in its own folder at /opt/chicle/punchy
# (separate from the Laravel tree) and is served by the same chicle-nginx.
set -euo pipefail
cd /opt/chicle
test -d ./punchy || { echo "Place the punchy repo at /opt/chicle/punchy first (git clone), then rerun."; exit 1; }
test -f ./punchy/.env || { echo "Missing /opt/chicle/punchy/.env (copy from .env.example and fill in)"; exit 1; }
test -f /etc/letsencrypt/live/punchy.chicle.ca/fullchain.pem || {
  echo "No cert for punchy.chicle.ca. Run: certbot certonly --nginx -d punchy.chicle.ca"; exit 1; }

echo "== 1. idempotent nginx + compose setup (backups kept) =="
python3 ./punchy/deploy/linode/setup.py \
  --nginx-conf ./nginx/chicle.conf \
  --compose ./docker-compose.yml

echo "== 2. nginx config validation =="
docker compose exec -T nginx nginx -t

echo "== 3. build + start Punchy =="
docker compose up -d --build punchy

echo "== 4. database migrations =="
for i in 1 2 3 4 5 6 7 8 9 10; do
  docker compose exec -T punchy-db pg_isready -U punchy -d punchy >/dev/null 2>&1 && break
  sleep 2
done
docker compose exec -T punchy npx prisma migrate deploy

echo "== 5. reload nginx with the new config =="
docker compose up -d nginx

echo "== 6. health =="
sleep 5
docker compose ps punchy
curl -fsS -o /dev/null -w 'punchy container: %{http_code}\n' -H 'Host: punchy.chicle.ca' http://punchy:3001/ || true
curl -fsS -o /dev/null -w 'public host: %{http_code}\n' https://punchy.chicle.ca/
