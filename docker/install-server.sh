#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Put the storefront on the winterarc.asia host: nginx site + Let's Encrypt cert.
#
# Run ON the server, as root, from the deployment checkout (/srv/maxx-frontend),
# after the container is up:
#
#   docker compose -f docker-compose.prod.yml up -d --build
#   ./docker/install-server.sh
#
# Idempotent: re-running it rewrites the same nginx site, keeps the existing
# certificate, and only asks certbot for a new one when the domain has none.
#
# Environment overrides
#   DOMAIN=ecom.winterarc.asia   hostname to serve (also picks docker/<domain>.conf)
#   APP_PORT=8080                loopback port the container is published on
#   CERTBOT_EMAIL=...            account e-mail (only used for a fresh account)
#   FORCE=1                      re-install the site template, discarding the
#                                certbot-managed TLS block (rarely wanted)
#   FORCE_CI_SCRIPT=1            re-install /usr/local/sbin/maxx-frontend-deploy.sh
#                                from docker/ci-deploy.sh (after editing it)
#
# TLS renewal is already handled by the host: certbot.timer runs `certbot renew`
# twice a day for every certificate in /etc/letsencrypt/renewal, and certbot's
# nginx installer reloads nginx after a successful renewal. Nothing to add.
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

DOMAIN="${DOMAIN:-ecom.winterarc.asia}"
APP_PORT="${APP_PORT:-8080}"

SITE_SRC="$ROOT_DIR/docker/${DOMAIN}.conf"
SITE_AVAIL="/etc/nginx/sites-available/${DOMAIN}.conf"
SITE_ENABLED="/etc/nginx/sites-enabled/${DOMAIN}.conf"
CERT="/etc/letsencrypt/live/${DOMAIN}/fullchain.pem"

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!! %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mxx %s\033[0m\n' "$*" >&2; exit 1; }

[ "$(id -u)" = "0" ] || die "run as root (sudo $0)"
[ -f "$SITE_SRC" ]   || die "missing site template: $SITE_SRC"
command -v nginx >/dev/null || die "nginx is not installed"

# ---------------------------------------------------------------------------
# 1. Container must already be running on the loopback port — otherwise nginx
#    would proxy to a dead upstream and every request would be a 502.
# ---------------------------------------------------------------------------
log "Checking the storefront container on 127.0.0.1:${APP_PORT}"
for _ in $(seq 1 15); do
  if curl -fsS -m 2 "http://127.0.0.1:${APP_PORT}/healthz" >/dev/null 2>&1; then
    echo "ok — container is answering"
    break
  fi
  sleep 2
done
curl -fsS -m 2 "http://127.0.0.1:${APP_PORT}/healthz" >/dev/null 2>&1 \
  || die "nothing answering on 127.0.0.1:${APP_PORT} — start it with: docker compose -f docker-compose.prod.yml up -d"

# ---------------------------------------------------------------------------
# 2. Install the nginx site
#
#    The template in this repo is the pre-certbot version (HTTP only): certbot
#    --nginx APPENDS the listen 443 / ssl_certificate / redirect block to the
#    installed file. Copying the template over an existing file would therefore
#    delete the certificate configuration, so it is only installed when it is not
#    there yet. Pass FORCE=1 to overwrite deliberately (then re-run
#    `certbot --nginx -d $DOMAIN --redirect` to put the TLS block back).
# ---------------------------------------------------------------------------
if [ -f "$SITE_AVAIL" ] && [ "${FORCE:-0}" != "1" ]; then
  log "Keeping the installed site config (certbot manages its TLS block)"
  echo "$SITE_AVAIL"
else
  log "Installing $SITE_AVAIL"
  install -m 0644 "$SITE_SRC" "$SITE_AVAIL"
fi
ln -sfn "$SITE_AVAIL" "$SITE_ENABLED"
mkdir -p /var/www/certbot

log "Testing nginx configuration"
nginx -t
systemctl reload nginx
echo "nginx reloaded"

# ---------------------------------------------------------------------------
# 3. Certificate — first run only; later runs keep whatever certbot manages.
# ---------------------------------------------------------------------------
if [ -f "$CERT" ]; then
  log "Certificate already present: $CERT"
else
  log "Requesting a Let's Encrypt certificate for ${DOMAIN}"
  CERTBOT_ARGS=(--nginx -d "$DOMAIN" --redirect --non-interactive --agree-tos --keep-until-expiring)
  if [ -n "${CERTBOT_EMAIL:-}" ]; then
    CERTBOT_ARGS+=(-m "$CERTBOT_EMAIL")
  fi
  if ! certbot "${CERTBOT_ARGS[@]}"; then
    warn "certbot failed. Most common cause: ${DOMAIN} has no A record pointing at this host."
    warn "Create the DNS record, then re-run: certbot --nginx -d ${DOMAIN} --redirect"
    exit 1
  fi
fi

# ---------------------------------------------------------------------------
# 4. CI release entry point
#
#    The GitHub Actions deploy key is locked to `bash
#    /usr/local/sbin/maxx-frontend-deploy.sh`, i.e. to a copy that lives OUTSIDE
#    the checkout, so a pushed commit cannot rewrite the root-owned script that
#    runs it. It is therefore installed only when missing (FORCE=1 to update it
#    deliberately after changing docker/ci-deploy.sh).
# ---------------------------------------------------------------------------
CI_SCRIPT_SRC="$ROOT_DIR/docker/ci-deploy.sh"
CI_SCRIPT_DEST="/usr/local/sbin/maxx-frontend-deploy.sh"

if [ -f "$CI_SCRIPT_SRC" ]; then
  if [ -x "$CI_SCRIPT_DEST" ] && [ "${FORCE_CI_SCRIPT:-0}" != "1" ]; then
    log "Keeping the installed CI release script"
    echo "$CI_SCRIPT_DEST"
  else
    log "Installing the CI release entry point"
    # sed guards against a CRLF checkout: the file is executed via its shebang,
    # so a stray \r turns the interpreter name into "bash\r".
    sed 's/\r$//' "$CI_SCRIPT_SRC" > "$CI_SCRIPT_DEST.tmp"
    chmod 0755 "$CI_SCRIPT_DEST.tmp"
    mv -f "$CI_SCRIPT_DEST.tmp" "$CI_SCRIPT_DEST"
  fi
fi

# ---------------------------------------------------------------------------
# 5. Prove the full path: container -> nginx via Host header -> public HTTPS
# ---------------------------------------------------------------------------
log "Verifying"
curl -fsS -o /dev/null -w "container   http://127.0.0.1:${APP_PORT}/      -> %{http_code}\n" \
  "http://127.0.0.1:${APP_PORT}/"
curl -fsS -o /dev/null -w "nginx       http://127.0.0.1/            -> %{http_code}\n" \
  -H "Host: ${DOMAIN}" http://127.0.0.1/

# The public check leaves the box (DNS -> Cloudflare -> back in), so it is the
# only one that can report a problem for a site that is actually fine: Cloudflare
# is blocked or throttled from some networks, and this host has no IPv6 egress
# while the domain publishes AAAA records. It is therefore skipped when the
# release script runs this (SKIP_PUBLIC_CHECK=1) — there, the container
# healthcheck is the gate — and kept for a manual first-time setup.
if [ "${SKIP_PUBLIC_CHECK:-0}" = "1" ]; then
  echo "public      https://${DOMAIN}/            -> skipped (SKIP_PUBLIC_CHECK=1)"
else
  curl -4 -fsS -o /dev/null -w "public      https://${DOMAIN}/            -> %{http_code}\n" \
    "https://${DOMAIN}/" \
    || warn "public HTTPS check inconclusive (DNS, CDN or ISP) — the site itself answered on 127.0.0.1 above"
fi

log "Renewal timer"
systemctl list-timers certbot.timer --no-pager | sed -n '1,3p'

log "Live on https://${DOMAIN}"
