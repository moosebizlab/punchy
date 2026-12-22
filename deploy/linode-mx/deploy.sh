#!/usr/bin/env bash
# Run ON the Linode as root, AFTER the mx branch is cloned to /opt/chicle/punchy-mx.
set -euo pipefail
cd /opt/chicle
bash ./punchy-mx/deploy/linode-mx/init-env.sh
test -f /etc/letsencrypt/live/punchy.kormexai.com/fullchain.pem || {
  echo "No cert for punchy.kormexai.com. Run: certbot certonly --webroot -w /var/www/certbot -d punchy.kormexai.com"; exit 1; }

echo "== 1. idempotent nginx + compose setup (backups kept) =="
python3 ./punchy-mx/deploy/linode-mx/setup.py \
  --nginx-conf ./nginx/chicle.conf \
  --compose ./docker-compose.yml

echo "== 2. build + start punchy-mx (nginx -t needs the upstream to resolve) =="
docker compose up -d --build punchy-mx

echo "== 3. nginx config validation =="
docker compose exec -T nginx nginx -t

echo "== 4. database migrations =="
for i in 1 2 3 4 5 6 7 8 9 10; do
  docker compose exec -T punchy-mx-db pg_isready -U punchy -d punchy >/dev/null 2>&1 && break
  sleep 2
done
docker compose exec -T punchy-mx npx prisma migrate deploy

echo "== 5. reload nginx with the new config =="
docker compose up -d --force-recreate nginx

echo "== 6. health =="
sleep 5
curl -fsS -o /dev/null -w 'public host: %{http_code}\n' https://punchy.kormexai.com/
