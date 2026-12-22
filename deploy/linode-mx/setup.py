#!/usr/bin/env python3
"""Idempotent Linode setup for the MEXICAN Punchy instance (punchy.kormexai.com).

Run ON the Linode as root (called by deploy.sh):
    python3 /opt/chicle/punchy-mx/deploy/linode-mx/setup.py \
        --nginx-conf /opt/chicle/nginx/chicle.conf \
        --compose /opt/chicle/docker-compose.yml

nginx/chicle.conf is a SINGLE-FILE bind mount: it must be edited IN PLACE
(truncate + write the same inode), never replaced with os.replace.
"""
import argparse
import shutil
from datetime import datetime, timezone

STAMP = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")

SERVER_BLOCK = """
# Punchy MX — canonical public host (added by deploy/linode-mx/setup.py)
server {
    listen 443 ssl;
    http2 on;
    server_name punchy.kormexai.com;

    ssl_certificate     /etc/letsencrypt/live/punchy.kormexai.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/punchy.kormexai.com/privkey.pem;

    client_max_body_size 4m;
    location / {
        proxy_pass http://punchy-mx:3001;
        proxy_http_version 1.1;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_read_timeout 60s;
    }
}
"""

COMPOSE_SERVICE = """  punchy-mx:
    build:
      context: ./punchy-mx
      dockerfile: deploy/linode/Dockerfile
    image: punchy-mx:local
    container_name: punchy-mx
    restart: unless-stopped
    env_file:
      - ./punchy-mx/.env
    environment:
      NODE_ENV: production
      PORT: 3001
      GOOGLE_APPLICATION_CREDENTIALS: /app/adc.json
    volumes:
      - ./punchy/adc.json:/app/adc.json:ro
      - ./punchy-mx/uploads:/app/public/uploads
    expose:
      - "3001"
    depends_on:
      - punchy-mx-db

  punchy-mx-db:
    image: postgres:16-alpine
    container_name: punchy-mx-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: punchy
      POSTGRES_PASSWORD: ${PUNCHY_MX_DB_PASSWORD:?set PUNCHY_MX_DB_PASSWORD in /opt/chicle/.env}
      POSTGRES_DB: punchy
    volumes:
      - ./punchy-mx-db:/var/lib/postgresql/data
    expose:
      - "5432"
"""


def backup(path):
    dest = f"{path}.bak-{STAMP}"
    shutil.copy2(path, dest)
    print(f"backup: {dest}")


def setup_nginx(path):
    text = open(path, encoding="utf-8").read()
    if "server_name punchy.kormexai.com" in text:
        print("nginx: punchy.kormexai.com server block already present")
        return True
    backup(path)
    with open(path, "w", encoding="utf-8") as f:   # same inode
        f.write(text.rstrip() + "\n" + SERVER_BLOCK)
    print("nginx: added server block for punchy.kormexai.com")
    return True


def setup_compose(path):
    text = open(path, encoding="utf-8").read()
    if "\n  punchy-mx:" in text:
        print("compose: punchy-mx service already present")
        return True
    lines = text.splitlines(keepends=True)
    for i, line in enumerate(lines):
        if line.rstrip() == "services:":
            backup(path)
            lines.insert(i + 1, COMPOSE_SERVICE + "\n")
            tmp = f"{path}.punchy-mx-tmp"
            with open(tmp, "w", encoding="utf-8") as f:
                f.write("".join(lines))
            import os
            os.replace(tmp, path)
            print("compose: added punchy-mx + punchy-mx-db services")
            return True
    print("ERROR: no top-level 'services:' line found", file=__import__("sys").stderr)
    return False


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--nginx-conf", default="/opt/chicle/nginx/chicle.conf")
    ap.add_argument("--compose", default="/opt/chicle/docker-compose.yml")
    a = ap.parse_args()
    if not setup_nginx(a.nginx_conf) or not setup_compose(a.compose):
        raise SystemExit(1)
