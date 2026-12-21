#!/usr/bin/env python3
"""Idempotent Linode setup for Punchy: nginx config + compose service.

Run ON the Linode as root (called by deploy.sh). Backs up each file before editing,
writes via a fresh inode, and never deletes existing config. Prints exactly what changed.

    python3 /opt/chicle/punchy/deploy/linode/setup.py \
        --nginx-conf /opt/chicle/nginx/chicle.conf \
        --compose /opt/chicle/docker-compose.yml
"""
import argparse
import os
import shutil
import sys
from datetime import datetime, timezone

STAMP = datetime.now(timezone.utc).strftime("%Y%m%d%H%M%S")

SERVER_BLOCK = """
# Punchy — canonical public host (added by deploy/linode/setup.py)
server {
    listen 443 ssl;
    http2 on;
    server_name punchy.chicle.ca;

    ssl_certificate     /etc/letsencrypt/live/punchy.chicle.ca/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/punchy.chicle.ca/privkey.pem;

    client_max_body_size 4m;
    location / {
        proxy_pass http://punchy:3001;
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

REDIRECT_BLOCK = """
    # Punchy canonical 301 (added by deploy/linode/setup.py)
    location ^~ /punchy {
        rewrite ^/punchy/?(.*)$ https://punchy.chicle.ca/$1 permanent;
    }
"""

COMPOSE_SERVICE = """  punchy:
    build:
      context: ./punchy
      dockerfile: deploy/linode/Dockerfile
    image: punchy:local
    container_name: punchy
    restart: unless-stopped
    env_file:
      - ./punchy/.env
    environment:
      NODE_ENV: production
      PORT: 3001
    expose:
      - "3001"
    depends_on:
      - punchy-db

  punchy-db:
    image: postgres:16-alpine
    container_name: punchy-db
    restart: unless-stopped
    environment:
      POSTGRES_USER: punchy
      POSTGRES_PASSWORD: ${PUNCHY_DB_PASSWORD:?set PUNCHY_DB_PASSWORD in ./punchy/.env}
      POSTGRES_DB: punchy
    volumes:
      - ./punchy-db:/var/lib/postgresql/data
    expose:
      - "5432"
"""


def backup(path: str) -> str:
    dest = f"{path}.bak-{STAMP}"
    shutil.copy2(path, dest)
    print(f"backup: {dest}")
    return dest


def write_fresh(path: str, text: str, in_place: bool = False) -> None:
    if in_place:
        # nginx/chicle.conf is a SINGLE-FILE bind mount into chicle-nginx. Replacing
        # the inode (os.replace) leaves the container holding the old file. Truncate
        # and write the SAME inode so the bind mount sees the new config.
        with open(path, "w", encoding="utf-8") as f:
            f.write(text)
        return
    tmp = f"{path}.punchy-tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        f.write(text)
    os.replace(tmp, path)


def setup_nginx(path: str) -> bool:
    if not os.path.isfile(path):
        print(f"ERROR: nginx conf not found: {path}", file=sys.stderr)
        return False
    original = open(path, encoding="utf-8").read()
    text = original
    changed = False

    if "server_name punchy.chicle.ca" not in text:
        backup(path)
        text = text.rstrip() + "\n" + SERVER_BLOCK
        changed = True
        print("nginx: added server block for punchy.chicle.ca")
    else:
        print("nginx: punchy.chicle.ca server block already present")

    if "location ^~ /punchy" not in text:
        # Target the TLS (443) app.chicle.ca server block, not the port-80 ACME redirect block.
        open_idx = -1
        idx = 0
        while True:
            idx = text.find("server_name app.chicle.ca", idx)
            if idx == -1:
                break
            candidate = text.rfind("server {", 0, idx)
            end = text.find("}", idx)
            block = text[candidate:end if end != -1 else len(text)]
            if "listen 443 ssl" in block[:idx - candidate]:
                open_idx = candidate
                break
            idx += 1
        if open_idx == -1:
            print("ERROR: could not find the TLS server block for app.chicle.ca", file=sys.stderr)
            return False
        insert_at = text.find("\n", open_idx) + 1
        if not changed:
            backup(path)
        text = text[:insert_at] + REDIRECT_BLOCK + text[insert_at:]
        changed = True
        print("nginx: added /punchy canonical 301 to the app.chicle.ca server block")
    else:
        print("nginx: /punchy 301 already present")

    if changed:
        write_fresh(path, text, in_place=True)
    cert = "/etc/letsencrypt/live/punchy.chicle.ca/fullchain.pem"
    if not os.path.isfile(cert):
        print(f"WARNING: {cert} not found on this host — run certbot before nginx -t")
    return True


def setup_compose(path: str) -> bool:
    if not os.path.isfile(path):
        print(f"ERROR: compose file not found: {path}", file=sys.stderr)
        return False
    text = open(path, encoding="utf-8").read()
    if "\n  punchy:" in text or text.startswith("  punchy:"):
        print("compose: punchy service already present")
        return True
    lines = text.splitlines(keepends=True)
    for i, line in enumerate(lines):
        if line.rstrip() == "services:":
            backup(path)
            lines.insert(i + 1, COMPOSE_SERVICE + "\n")
            write_fresh(path, "".join(lines))
            print("compose: added punchy service (no host port, same network as chicle-nginx)")
            return True
    print("ERROR: no top-level 'services:' line found — add the service manually from docker-compose.snippet.yml", file=sys.stderr)
    return False


def setup_compose_env(punchy_env: str, compose_env: str) -> bool:
    """Docker Compose substitutes ${PUNCHY_DB_PASSWORD} from the PROJECT .env
    (/opt/chicle/.env), NOT from the service's env_file. Mirror it there."""
    if not os.path.isfile(punchy_env):
        print("ERROR: missing punchy .env", file=sys.stderr)
        return False
    password = None
    for line in open(punchy_env, encoding="utf-8"):
        if line.strip().startswith("PUNCHY_DB_PASSWORD="):
            password = line.strip().split("=", 1)[1].strip().strip('"').strip("'")
            break
    if not password or "replace-with" in password:
        print("ERROR: set PUNCHY_DB_PASSWORD in punchy/.env first", file=sys.stderr)
        return False
    if os.path.isfile(compose_env):
        text = open(compose_env, encoding="utf-8").read()
        if "PUNCHY_DB_PASSWORD=" in text:
            print("compose env: PUNCHY_DB_PASSWORD already present")
            return True
        backup(compose_env)
        with open(compose_env, "a", encoding="utf-8") as f:
            if text and not text.endswith("\n"):
                f.write("\n")
            f.write(f"PUNCHY_DB_PASSWORD={password}\n")
        print("compose env: mirrored PUNCHY_DB_PASSWORD (for ${...} substitution)")
    else:
        with open(compose_env, "w", encoding="utf-8") as f:
            f.write(f"PUNCHY_DB_PASSWORD={password}\n")
        os.chmod(compose_env, 0o600)
        print("compose env: created with PUNCHY_DB_PASSWORD (0600)")
    return True


if __name__ == "__main__":
    ap = argparse.ArgumentParser()
    ap.add_argument("--nginx-conf", default="/opt/chicle/nginx/chicle.conf")
    ap.add_argument("--compose", default="/opt/chicle/docker-compose.yml")
    ap.add_argument("--punchy-env", default="/opt/chicle/punchy/.env")
    ap.add_argument("--compose-env", default="/opt/chicle/.env")
    args = ap.parse_args()
    ok = (setup_nginx(args.nginx_conf) and setup_compose(args.compose)
          and setup_compose_env(args.punchy_env, args.compose_env))
    if not ok:
        print("Setup incomplete. Restore from the .bak-* files if needed.", file=sys.stderr)
        sys.exit(1)
    print("setup: done (run `docker compose exec -T nginx nginx -t` next)")
