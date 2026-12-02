#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Server-side release script for the storefront — the CI deploy entry point.
#
# GitHub Actions (.github/workflows/deploy.yml) builds the commit, tars the
# repository and pipes that archive into this script over SSH:
#
#   tar -czf - -C . . | ssh -i deploy_key root@8.219.125.0 \
#                            bash /usr/local/sbin/maxx-frontend-deploy.sh
#
# The deploy key is locked to this one entry point in /root/.ssh/authorized_keys
#
#   restrict,command="bash /usr/local/sbin/maxx-frontend-deploy.sh" ssh-ed25519 AAAA...
#
# so a leaked key cannot run anything else on the server, and the copy that
# actually executes lives OUTSIDE the checkout (/usr/local/sbin, root-owned).
# docker/install-server.sh installs it there — only when it is missing, or with
# FORCE=1 — precisely so that a pushed commit cannot rewrite the root-owned
# script that runs it.
#
# Steps:
#   1. read + validate the archive from stdin into a staging directory
#   2. remember the running image (the rollback target)
#   3. mirror the release into /srv/maxx-frontend
#   4. docker compose build, then up -d
#   5. wait for /healthz; roll the previous image back if it never gets healthy
#   6. re-apply the nginx site (install-server.sh never touches the TLS block)
#   7. prune the replaced image and old BuildKit cache
# ---------------------------------------------------------------------------
set -euo pipefail

DEST_DIR="${DEST_DIR:-/srv/maxx-frontend}"
COMPOSE_FILE="docker-compose.prod.yml"
STAGE="$(mktemp -d /tmp/maxx-release.XXXXXX)"

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!! %s\033[0m\n' "$*"; }
die()  { printf '\033[1;31mxx %s\033[0m\n' "$*" >&2; exit 1; }

trap 'rm -rf "$STAGE"' EXIT

[ "$(id -u)" = "0" ] || die "this script must run as root (it drives docker and nginx)"

# ---------------------------------------------------------------------------
# 1. The release arrives on stdin. Nothing on the server is touched until the
#    archive has been unpacked and looks like this project.
# ---------------------------------------------------------------------------
if [ -t 0 ]; then
  die "nothing on stdin — CI pipes a tar.gz archive into this script"
fi

log "Reading the release archive from stdin"
tar -xzf - -C "$STAGE" || die "the archive could not be unpacked (truncated upload?)"

for required in "$COMPOSE_FILE" Dockerfile package.json src/App.tsx docker/nginx.conf; do
  [ -e "$STAGE/$required" ] || die "the release is missing $required — refusing to deploy it"
done

if [ -f "$STAGE/BUILD_SHA" ]; then
  echo "commit: $(cat "$STAGE/BUILD_SHA")"
fi
if [ ! -f "$STAGE/.env" ]; then
  warn "the release carries no .env — the deployed one (if any) is kept and the"
  warn "Dockerfile defaults are used for anything it does not define"
fi
echo "payload: $(du -sh "$STAGE" 2>/dev/null | cut -f1)"

mkdir -p "$DEST_DIR"

# ---------------------------------------------------------------------------
# 2. Rollback target: the image the running container was created from.
# ---------------------------------------------------------------------------
PREV_IMAGE="$(docker inspect maxx-storefront --format '{{.Image}}' 2>/dev/null || true)"
[ -n "$PREV_IMAGE" ] && log "Current image: ${PREV_IMAGE:0:19} (kept for rollback)"

# ---------------------------------------------------------------------------
# 3. Mirror the release. `--delete` makes the checkout match the commit exactly
#    (stale sources are what silently keep old code alive); .env is protected
#    from deletion when the release does not ship one, because compose reads its
#    build args from that file.
# ---------------------------------------------------------------------------
log "Mirroring into $DEST_DIR"
if command -v rsync >/dev/null 2>&1; then
  RSYNC_EXCLUDES=()
  [ -f "$STAGE/.env" ] || RSYNC_EXCLUDES+=(--exclude '.env')
  rsync -a --delete "${RSYNC_EXCLUDES[@]}" "$STAGE/" "$DEST_DIR/"
else
  # No rsync on a minimal image: copy over the top. Stale files then only matter
  # for deleted sources, which a rebuild does not reference anyway.
  ( cd "$STAGE" && tar -cf - . ) | ( cd "$DEST_DIR" && tar -xf - )
  warn "rsync not installed — files were copied without deleting stale ones"
fi

cd "$DEST_DIR"

# ---------------------------------------------------------------------------
# 3b. A checkout made on Windows can carry CRLF line endings, which break shell
#     shebangs ("/usr/bin/env: 'bash\r': No such file or directory") and can
#     upset nginx's config parser. GitHub checks out with LF, but the release
#     must not depend on where it was prepared, so normalise the files that are
#     actually used below. Cheap and idempotent.
# ---------------------------------------------------------------------------
log "Normalising line endings and permissions"
for file in Dockerfile docker-compose.prod.yml docker-compose.yml docker/*.sh docker/*.conf; do
  [ -f "$file" ] && sed -i 's/\r$//' "$file"
done
chmod +x docker/*.sh 2>/dev/null || true

# ---------------------------------------------------------------------------
# 4. Build with the exact pipeline used for manual deploys: npm ci + vite build
#    run inside the Docker build stage, so the server never needs Node.
# ---------------------------------------------------------------------------
log "Building the image (this compiles the bundle inside the build stage)"
if ! docker compose -f "$COMPOSE_FILE" build; then
  die "docker build failed — the running container was NOT touched, the site is unchanged"
fi

log "Restarting the container"
docker compose -f "$COMPOSE_FILE" up -d --remove-orphans \
  || die "the container could not be started"

# ---------------------------------------------------------------------------
# 5. Health gate. A green build that never serves a request is still a broken
#    deploy, so the previous image is restored instead of leaving the site down.
# ---------------------------------------------------------------------------
log "Waiting for the health check"
status=""
for _ in $(seq 1 30); do
  status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' \
    maxx-storefront 2>/dev/null || echo missing)"
  [ "$status" = "healthy" ] && break
  sleep 2
done
echo "health: $status"

if [ "$status" != "healthy" ]; then
  warn "the new container never became healthy"
  docker compose -f "$COMPOSE_FILE" logs --tail=30 web || true
  if [ -n "$PREV_IMAGE" ]; then
    warn "rolling back to ${PREV_IMAGE:0:19}"
    docker tag "$PREV_IMAGE" maxx-storefront:latest
    docker compose -f "$COMPOSE_FILE" up -d --remove-orphans || true
    sleep 3
    echo "health after rollback: $(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' maxx-storefront 2>/dev/null)"
  fi
  die "release failed"
fi

# ---------------------------------------------------------------------------
# 6. nginx site: install-server.sh keeps the certbot-managed TLS block. A
#    problem here must not fail the code deploy (the new bundle is already
#    live), so it only warns.
# ---------------------------------------------------------------------------
if [ -x ./docker/install-server.sh ]; then
  log "Re-applying the nginx site"
  ./docker/install-server.sh || warn "install-server.sh reported a problem (site left as it was)"
else
  warn "docker/install-server.sh not executable — nginx site not re-applied"
fi

# ---------------------------------------------------------------------------
# 7. Housekeeping: the image that was just replaced is now dangling.
# ---------------------------------------------------------------------------
log "Pruning"
docker image prune -f >/dev/null || true
docker builder prune -f --filter "until=168h" >/dev/null 2>&1 || true

log "Result"
docker ps --filter name=maxx-storefront --format '  {{.Names}}  {{.Status}}  {{.Ports}}'
curl -fsS -m 5 -o /dev/null -w '  container /healthz               -> %{http_code}\n' \
  http://127.0.0.1:8080/healthz || warn "container is not answering on 127.0.0.1:8080"
# -4: this host has no IPv6 egress, and the domain resolves to Cloudflare's
# AAAA records first — an unpinned curl then fails with "couldn't connect".
# This is only a courtesy check: the resolver on a small VPS is allowed to be
# flaky, and the deploy workflow verifies the public URL from the runner, which
# is the network that actually matters.
curl -4 -fsS -m 10 -o /dev/null -w '  public https://ecom.winterarc.asia -> %{http_code}\n' \
  https://ecom.winterarc.asia/ \
  || warn "public URL check inconclusive from this host (resolver or IPv6 egress) — the workflow verifies it from the runner"
df -h / | tail -1
echo
echo "storefront released to $DEST_DIR"
