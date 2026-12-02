#!/usr/bin/env bash
# ---------------------------------------------------------------------------
# Build + deploy the storefront container and keep the server disk clean.
#
#   ./docker/deploy.sh                 build (reusing cache), restart, prune
#   ./docker/deploy.sh --no-cache      full rebuild + fresh base images
#   ./docker/deploy.sh --cleanup-only  prune only, leave the running site alone
#
# Environment overrides
#   APP_PORT=8080           host port (also read from .env by compose)
#   CACHE_TTL=168h          keep BuildKit cache entries this long (default 7d)
#   KEEP_BUILD_CACHE=0      drop the whole BuildKit cache after the deploy
#   PRUNE=0                 skip the cleanup step entirely
#
# Why the prune step exists: every redeploy leaves the previous
# `maxx-storefront:latest` behind as a dangling image, and BuildKit keeps its
# layer cache (node_modules, dist, npm cache from the build stage) under
# /var/lib/docker. On a small VPS those two grow to tens of GB unnoticed.
# ---------------------------------------------------------------------------
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

COMPOSE="${COMPOSE:-docker compose}"
CACHE_TTL="${CACHE_TTL:-168h}"
KEEP_BUILD_CACHE="${KEEP_BUILD_CACHE:-1}"
BUILD_ARGS=(--pull)

log()  { printf '\n\033[1;34m==> %s\033[0m\n' "$*"; }
warn() { printf '\033[1;33m!! %s\033[0m\n' "$*"; }

prune() {
  if [ "${PRUNE:-1}" = "0" ]; then
    warn "PRUNE=0 — skipping cleanup"
    return
  fi

  # 1. Dangling images: the previous :latest of this project after the rebuild.
  log "Removing dangling images (previous builds of this project)"
  docker image prune -f

  # 2. BuildKit layer cache. Unless asked to keep all of it, drop entries that
  #    have not been used for CACHE_TTL.
  if [ "$KEEP_BUILD_CACHE" = "0" ]; then
    log "Dropping the whole BuildKit cache"
    docker builder prune -a -f
  else
    log "Pruning BuildKit cache entries older than ${CACHE_TTL}"
    docker builder prune -f --filter "until=${CACHE_TTL}"
  fi

  # 3. Harmless report — shows images / containers / volumes / cache sizes.
  log "Disk usage after cleanup"
  docker system df
}

deploy() {
  local no_cache=0
  for arg in "$@"; do
    if [ "$arg" = "--no-cache" ]; then
      no_cache=1
    fi
  done

  log "Building image (${COMPOSE} build ${BUILD_ARGS[*]:-})"
  if [ "$no_cache" = "1" ]; then
    BUILD_ARGS+=(--no-cache)
  fi
  $COMPOSE build "${BUILD_ARGS[@]}"

  log "Restarting container"
  $COMPOSE up -d --remove-orphans

  # Give the healthcheck a moment, then report the real state instead of the
  # "up" that Docker prints before the first probe runs.
  log "Waiting for the healthcheck"
  local status="" port=""
  for _ in $(seq 1 20); do
    status="$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' maxx-storefront 2>/dev/null || echo missing)"
    if [ "$status" = "healthy" ]; then
      break
    fi
    sleep 2
  done
  echo "health: ${status}"
  if [ "$status" != "healthy" ]; then
    warn "Container is not healthy yet — inspect with: $COMPOSE logs --tail=50 web"
  fi

  prune

  port="$(docker port maxx-storefront 8080/tcp 2>/dev/null | head -n1 | sed 's/.*://' || true)"
  if [ -n "${port:-}" ]; then
    echo "Live on http://localhost:${port}"
  fi
}

case "${1:-}" in
  --cleanup-only) prune ;;
  --no-cache)     deploy --no-cache ;;
  "")             deploy ;;
  *)              echo "usage: $0 [--no-cache|--cleanup-only]" >&2; exit 2 ;;
esac
