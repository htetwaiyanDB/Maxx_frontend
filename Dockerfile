# syntax=docker/dockerfile:1.7
# ---------------------------------------------------------------------------
# MAX-X Moto storefront — production image
#
#   build:  docker compose build            (or: docker build -t maxx-storefront .)
#   run:    docker compose up -d
#   deploy: ./docker/deploy.sh              (build + restart + prune old cache)
#
# Stage 1 compiles the Vite bundle, stage 2 serves only the compiled output, so
# the final image contains no node_modules, no sources, no npm/build cache and
# no *.tsbuildinfo — it is a ~45 MB nginx image instead of a ~600 MB node one.
# ---------------------------------------------------------------------------

# Build-time versions, kept in one place. Bump here, nothing else.
#   node 22  = current LTS (Vite 5 / tsc 5.6 need >= 18)
#   nginx    = official alpine tags; 1.27 is the mainline branch this was
#              validated against (any nginx:1.25+ supports the config as-is)
ARG NODE_VERSION=22
ARG NGINX_VERSION=1.27

# ===========================================================================
# 1/2 — build the static bundle
# ===========================================================================
FROM node:${NODE_VERSION}-alpine AS build
WORKDIR /app

# Vite inlines VITE_* into the JS bundle at BUILD time (not runtime), so these
# are build args and changing one requires a rebuild, not a container restart.
# The defaults mirror netlify.toml so the image is usable out of the box; the
# publishable key is a public value — it ships in the browser bundle anyway.
ARG VITE_MEDUSA_BACKEND_URL=https://apimedusa.winterarc.asia
ARG VITE_MEDUSA_PUBLISHABLE_KEY=pk_24a9930319c7972857ec76bc441a0088526cfb83e3ccc8b7414e5930e751104a
ARG NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=
ARG VITE_SUPPORT_PHONE=+959974880709
ENV VITE_MEDUSA_BACKEND_URL=${VITE_MEDUSA_BACKEND_URL} \
    VITE_MEDUSA_PUBLISHABLE_KEY=${VITE_MEDUSA_PUBLISHABLE_KEY} \
    NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY=${NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY} \
    VITE_SUPPORT_PHONE=${VITE_SUPPORT_PHONE}

# Keep the compiler inside a small host's RAM budget: without a cap a runaway
# tsc/vite process can consume every byte of the machine. Raise to 1024 only if
# a future dependency graph needs it.
ENV NODE_OPTIONS=--max-old-space-size=768 \
    CI=true \
    npm_config_audit=false \
    npm_config_fund=false \
    npm_config_update_notifier=false \
    npm_config_loglevel=warn

# 1) Dependency layer — re-runs only when the lockfile changes.
#    The BuildKit cache mount keeps npm's HTTP cache in the builder, never in
#    the image; docker/deploy.sh prunes it once it gets old.
COPY package.json package-lock.json ./
RUN --mount=type=cache,target=/root/.npm,sharing=locked \
    npm ci --no-audit --no-fund

# 2) Build layer — config files and sources only. `.env` is deliberately absent
#    from the build context (see .dockerignore) so the build args above are the
#    only values Vite can inline.
COPY tsconfig.json tsconfig.node.json vite.config.ts postcss.config.js tailwind.config.js index.html ./
COPY src ./src
# static assets copied verbatim into dist/ by Vite (favicon + apple-touch-icon)
COPY public ./public
# `npm run check:env` (scripts/check-env.mjs) is the same guard the Netlify
# build runs; only that one script is copied, not the whole scripts/ folder.
COPY scripts/check-env.mjs ./scripts/check-env.mjs

# Fail fast with a readable error instead of shipping a bundle that calls
# http://localhost:9000 (the app silently falls back to it when the backend URL
# is missing). `npm run check:env` logs the exact values being inlined.
RUN npm run check:env \
 && case "${VITE_MEDUSA_BACKEND_URL}" in \
      ""|*localhost*|*127.0.0.1*) \
        echo "ERROR: VITE_MEDUSA_BACKEND_URL='${VITE_MEDUSA_BACKEND_URL}' is not reachable from a browser." >&2; \
        echo "       Pass --build-arg VITE_MEDUSA_BACKEND_URL=https://your-backend.example.com" >&2; \
        exit 1 ;; \
    esac \
 && case "${VITE_MEDUSA_PUBLISHABLE_KEY}" in \
      ""|pk_replace_me|pk_...|undefined) \
        echo "ERROR: VITE_MEDUSA_PUBLISHABLE_KEY is missing or still a placeholder" >&2; \
        echo "       Pass --build-arg VITE_MEDUSA_PUBLISHABLE_KEY=pk_..." >&2; \
        exit 1 ;; \
    esac \
 && npm run build \
 && test -f dist/index.html

# ===========================================================================
# 2/2 — serve the static bundle (nginx, no Node, no build tooling)
# ===========================================================================
FROM nginx:${NGINX_VERSION}-alpine AS runtime

LABEL org.opencontainers.image.title="maxx-storefront" \
      org.opencontainers.image.description="MAX-X Moto storefront — Vite/React build served by nginx" \
      org.opencontainers.image.source="https://github.com/htetwaiyanDB/Maxx_frontend"

# Start from a clean nginx install:
#   * the stock :80 server block is replaced by our :8080 one
#   * the image's entrypoint hooks rewrite nginx.conf at start-up, which fights
#     the read-only root filesystem used for the container — the config below is
#     complete, so they are not needed.
RUN rm -f /etc/nginx/conf.d/default.conf && rm -rf /docker-entrypoint.d

COPY docker/nginx.conf   /etc/nginx/nginx.conf
COPY docker/default.conf /etc/nginx/conf.d/default.conf

# Only the compiled bundle crosses the stage boundary: no node_modules, no
# sources, no npm cache, no tsbuildinfo in the shipped image.
COPY --from=build /app/dist /usr/share/nginx/html

EXPOSE 8080

# Uses busybox wget from the alpine base — no extra packages, no curl.
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget -q -O /dev/null http://127.0.0.1:8080/healthz || exit 1

# Foreground so Docker supervises the master process; SIGQUIT = nginx graceful
# shutdown, which lets in-flight requests finish before the container stops.
STOPSIGNAL SIGQUIT
CMD ["nginx", "-g", "daemon off;"]

