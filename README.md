# MAX-X frontend

MAX-X Moto storefront frontend — a Burmese/English single-page shop UI built with
**Vite + React 18 + TypeScript + Tailwind CSS**, talking to a **Medusa** backend.

## Requirements

- Node.js 18+ (20+ recommended)
- A running Medusa backend exposing a publishable API key

## Getting started

```bash
npm install
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
npm run dev
```

Vite serves the dev build (default: http://localhost:5173).
During `npm run dev`, storefront `/store` requests are proxied through Vite to
`VITE_MEDUSA_BACKEND_URL`. This avoids browser CORS preflight failures while
testing locally. Restart Vite after changing `.env`. Production builds still
request the configured backend URL directly, so its CORS policy must allow the
deployed storefront origin.

## Environment variables

Create a `.env` file in the project root (it is git-ignored):

| Variable | Description |
| --- | --- |
| `VITE_MEDUSA_BACKEND_URL` | Base URL of the Medusa backend, no trailing slash (local: `http://localhost:9000`, deployed: `https://apimedusa.winterarc.asia`) |
| `VITE_MEDUSA_PUBLISHABLE_KEY` | Publishable API key from Medusa Admin → Settings → Publishable API keys |
| `NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY` | Optional alternative publishable key; takes precedence when set. |
| `VITE_MEDUSA_SALES_CHANNEL_ID` | Required when the publishable key covers multiple sales channels; choose one linked to that key. |
| `VITE_SUPPORT_PHONE` | Optional. Storefront hotline / Viber number in E.164, defaults to `+959974880709` |

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
| `npm run test:catalog` | Verify catalog requests, sales channel, and result mapping |
| `npm run check:catalog` | Check the configured catalog routes and storefront fallback against the live backend |
| `npm run preview` | Preview the production build locally |
| `npm run test:logic` | Pure-logic tests (product mapping, routing, phone normalisation, MMK formatting, error codes) |
| `npm run test:render` | Renders every route through `react-dom/server` with stubbed globals to catch render crashes |
| `npm run check:api` | Calls the backend from `.env` (`/health`, `/store/regions`, categories, products, MaxX routes) and reports what works |
| `npm run check:env` | Prints the `VITE_*` values a build would inline; fails the Netlify build when one is missing or still `pk_...` |
| `npm run admin:keys` | Logs into the Admin API and prints (or creates) the publishable key, linking a sales channel |

The two test scripts bundle the real source with the `esbuild` that ships with Vite — no extra dependency is installed.

## Routes (pathname router, no router dependency)

| Path | Screen |
| --- | --- |
| `/` | Home: hero, categories, promotions, popular/featured products, finder shortcut, support |
| `/products?q=&category=` | Catalog with search, filters and sorting |
| `/product/:id` | Product detail: gallery, SKU, options, stock, quantity pricing, wishlist |
| `/finder` | Motorcycle finder (brand → compatible products) |
| `/orders`, `/orders/:id` | Orders placed on this device, status timeline, reorder, after-sales |
| `/wishlist` | Device-local wishlist |

Because the storefront uses pathname routing, the production host must rewrite unknown
paths to `index.html` (Vite dev and `npm run preview` already do this, and `/products`
needed the same rewrite before this change).

## Project structure

```
src/
  App.tsx                 # providers + layout shell + route switch
  main.tsx                # React entry point
  i18n.ts                 # Burmese/English copy, status labels, template helper
  app.css                 # styles added for catalog, product, orders, dialogs
  components/
    common/               # loading/empty/error states, quantity stepper, confirm dialog
    layout/               # utility bar, header, footer, mobile help
    product/              # product card + grid
    cart/                 # cart drawer (cart → checkout → confirmation)
    checkout/             # checkout flow (OTP → details → review) and order confirmation
  contexts/               # language, toast, wishlist, device orders, cart, auth
  features/orders/        # after-sales form
  hooks/                  # catalog/categories hooks, debounce
  lib/                    # maxx-api, catalog cache, router, storage, errors, formatting
  pages/                  # home, catalog, product, finder, orders, wishlist
  types/maxx.ts           # API + view-model types mirrored from the backend
  data/myanmar.ts         # region/state reference list
  styles.css              # Tailwind layers + global styles (existing design system)
  locale.css              # typography for Burmese text (Noto Sans Myanmar)
  checkout.css            # cart/checkout styles (existing design system)
index.html                # HTML shell, fonts, meta tags
scripts/                  # smoke harnesses used by npm run test:logic / test:render
Dockerfile                # multi-stage build: node:22 build stage -> nginx:1.27 runtime
docker-compose.yml        # run config: CPU/RAM limits, read-only rootfs, tmpfs, log rotation
docker-compose.prod.yml   # same, but bound to 127.0.0.1:8080 (TLS terminated by the host nginx)
docker/nginx.conf         # memory-tuned nginx main config (1 worker, gzip, no disk cache)
docker/default.conf       # :8080 server, SPA fallback, cache headers, /healthz
docker/deploy.sh          # build + restart + prune old images / BuildKit cache
docker/ecom.winterarc.asia.conf  # host nginx site: proxy 127.0.0.1:8080, certbot webroot
docker/install-server.sh  # install that site + obtain/renew the Let's Encrypt cert
```

## Backend expectations

The storefront calls the Medusa store API plus the MaxX custom routes:

- `POST /store/maxx/auth/otp/send`, `POST /store/maxx/auth/otp/verify` (phone OTP, guest-cart merge)
- `POST /store/maxx/checkout` (MaxX order creation, requires a verified customer token and `x-idempotency-key`)
- `GET /store/maxx/brands`, `GET /store/maxx/compatibility`, `GET /store/maxx/pricing`
- `GET /store/orders/:id/viber-handoff`, `POST /store/orders/:id/cancel`, `POST /store/orders/:id/after-sales`

Known missing backend endpoints (order history, single order read, motorcycle models,
voucher preview, tier listing, township data, wishlist, profile update, refunds) are
listed with expected contracts in `API_INTEGRATION_GAP_REPORT.md` and
`BACKEND_CHANGES_REQUIRED.md`. Nothing is faked in the UI.

## Running in Docker (self-hosted)

The repo ships a production container: a multi-stage `Dockerfile` (Node build →
nginx runtime), `docker/nginx.conf`, `docker/default.conf`, `docker-compose.yml`
and `docker/deploy.sh`.

| Item | Value |
| --- | --- |
| Build stage | `node:22-alpine`, `npm ci` + `tsc -b && vite build`, Node heap capped at 768 MB |
| Runtime stage | `nginx:1.27-alpine` + `dist/` only — no Node, no `node_modules`, no npm/build cache (~45 MB) |
| Port | `8080` in the container, `APP_PORT` on the host (default `8080`) |
| CPU / RAM ceiling | `0.50` CPU / `128 MB` (`cpus` + `mem_limit`, hard cgroup limits) |
| Filesystem | read-only rootfs; nginx temp dirs and pid live in `tmpfs` → nothing is cached on the server disk |
| Logs | stdout/stderr, rotated by the `json-file` driver (10 MB × 3) |
| Health | `GET /healthz` (also drives `docker compose ps` / restarts) |

```bash
# build + start (values come from .env, falling back to the Dockerfile defaults)
docker compose up -d --build
docker compose ps                        # STATUS should become "healthy"
curl -s http://localhost:8080/healthz    # -> ok

# rebuild after a code change, then remove the previous image + old build cache
./docker/deploy.sh                        # or: bash docker/deploy.sh

# logs (nothing is written to the host disk)
docker compose logs -f web
```

`VITE_*` values are inlined into the bundle **at build time**, so changing the
backend URL or the publishable key needs a rebuild, not a restart:

```bash
VITE_MEDUSA_BACKEND_URL=https://api.example.com VITE_MEDUSA_PUBLISHABLE_KEY=pk_… \
  docker compose build --no-cache && docker compose up -d
```

### CPU / memory limits

`docker-compose.yml` sets the ceilings; serving ~100 kB gzipped static files uses
well under 20 MB of RSS and no CPU between requests, so the defaults are generous.
Tune them there (or per run):

```bash
docker run -d --name maxx-storefront -p 8080:8080 \
  --cpus 0.5 --memory 128m --memory-swap 128m \
  --read-only --tmpfs /tmp:rw,noexec,nosuid,size=16m \
  --tmpfs /var/cache/nginx:rw,noexec,nosuid,size=8m \
  --restart unless-stopped maxx-storefront:latest
```

- `--cpus 0.5` = 50 % of one core. `mem_limit` is a hard cap: past it the kernel
  OOM-kills the container (and `restart: unless-stopped` brings it back).
- `mem_reservation: 32m` is the soft target the host reclaims toward first.
- The build stage is capped too (`NODE_OPTIONS=--max-old-space-size=768`), so a
  `docker compose build` cannot exhaust the server's RAM.
- On a 512 MB VPS use `cpus: "0.25"` / `mem_limit: 64m`; nginx does not need more.

### Why a deploy is never served from an old cache

| Path | `Cache-Control` | Why |
| --- | --- | --- |
| `/`, every SPA route, `index.html` | `no-store, no-cache, must-revalidate` | `index.html` is the only file that references the current asset hashes — caching it is what keeps users on an old build |
| `/assets/*` (`index-<hash>.js/css`) | `public, max-age=31536000, immutable` | content-hashed names, so an old URL is never rewritten |
| `/healthz` | not logged, not cached | probe endpoint |

Container-side nothing survives a recreate either: the root filesystem is
read-only, nginx's `client_body_temp`/`proxy_temp`/pid are on `tmpfs`, and the
image itself is rebuilt from a fresh build stage.

On the server, `docker/deploy.sh` also cleans the two things that silently grow:

```bash
./docker/deploy.sh                  # dangling images + builder cache older than 7 days
CACHE_TTL=24h ./docker/deploy.sh    # more aggressive
KEEP_BUILD_CACHE=0 ./docker/deploy.sh   # drop the whole BuildKit cache
./docker/deploy.sh --cleanup-only   # prune only, site keeps running
docker system df                    # what images/cache/volumes cost
```

No bash on the host (plain Windows / Docker Desktop)? The same steps in PowerShell:

```powershell
docker compose build --pull; docker compose up -d --remove-orphans
docker image prune -f
docker builder prune -f --filter "until=168h"
docker system df
```

`docker image prune -f` only removes *dangling* (untagged) images, so the previous
build of this project disappears while tagged images stay. Add `docker builder prune -a -f`
when the build cache itself has to go.

### Production deployment on `ecom.winterarc.asia`

The live storefront runs on the same host as the Medusa backend (`8.219.125.0`,
`/srv/maxx-frontend`). Ports 80/443 there already belong to the system nginx, so
the container is published on loopback only and nginx terminates TLS:

```
browser --https--> host nginx (ecom.winterarc.asia, Let's Encrypt)
                  --http--> 127.0.0.1:8080 (maxx-storefront container)
```

```bash
# on the server, as root
cd /srv/maxx-frontend
docker compose -f docker-compose.prod.yml up -d --build   # rebuild + (re)start
./docker/install-server.sh                                # nginx site + certificate
docker compose -f docker-compose.prod.yml logs -f web     # access log
```

`./docker/install-server.sh` is idempotent: it installs
`docker/ecom.winterarc.asia.conf` **only if the site is not installed yet**,
reloads nginx, and only calls `certbot` when
`/etc/letsencrypt/live/ecom.winterarc.asia` does not exist yet. It never
overwrites the certbot-managed file (that would delete the `listen 443` /
`ssl_certificate` block) unless `FORCE=1` is passed. Renewal needs no extra work
— the host's `certbot.timer` renews every certificate twice a day and reloads
nginx afterwards.

Prerequisites outside this repo:

- DNS: `A ecom -> 8.219.125.0` at Cloudflare (DNS-only for the first issuance).
- The backend already allows the origin (`STORE_CORS=/.+/` on the test server).
- Ports 80/443 open in the cloud security group (they already are for
  `apimedusa.winterarc.asia`).

### CI/CD (GitHub Actions)

Two workflows, both in `.github/workflows/`:

| Workflow | Trigger | What it does |
| --- | --- | --- |
| `ci.yml` | every pull request, every push to a non-`main` branch | `npm ci`, `check:env`, logic + render tests, `npm run build`, verifies `dist/` really contains a bundle that does not call `localhost:9000`, validates `docker-compose.prod.yml` |
| `deploy.yml` | push to `main`, manual dispatch | runs the same build, then ships the commit to the server and releases it |

`deploy.yml` does not run commands on the server. It tars the checkout, pipes
the archive over SSH, and the server's **restricted** deploy key runs exactly
one script with it:

```
restrict,command="bash /usr/local/sbin/maxx-frontend-deploy.sh" ssh-ed25519 AAAA...
```

`docker/ci-deploy.sh` is the source of that script, and it lives outside the
checkout on purpose (a pushed commit must not be able to rewrite the root-owned
program that runs it). To update it after editing:

```bash
cd /srv/maxx-frontend && FORCE_CI_SCRIPT=1 ./docker/install-server.sh
```

What the release script does: mirror the archive into `/srv/maxx-frontend`
(`rsync --delete`, normalising CRLF so a Windows checkout cannot break the
shebangs), `docker compose build`, `up -d`, wait for `healthy`, roll the previous
image back if it never gets there, re-apply the nginx site (never touching the
certbot block), prune the replaced image, print the result.

**No step checks the public URL, on purpose.** The site is served through
Cloudflare, which is blocked or throttled from some networks, so a `curl` against
`https://ecom.winterarc.asia` would turn a run red while the site is perfectly
healthy — and a red run has to mean "this deploy broke something". The gate is
the container's own healthcheck (`127.0.0.1:8080/healthz`) inside the release
script, which never leaves the server and therefore cannot be influenced by DNS,
CDN or ISP. `docker/install-server.sh` still offers the public check for a manual
first-time setup; the release script calls it with `SKIP_PUBLIC_CHECK=1`.

The `.env` compose reads its build args from is **generated by the workflow**
(`VITE_*` come from repository variables, falling back to the values committed in
the workflow), so the deployed configuration always matches the commit. The live
commit is recorded in `/srv/maxx-frontend/BUILD_SHA` and printed at the top of
every release log.

Repository secrets (Settings → Secrets and variables → Actions):

| Secret | Value |
| --- | --- |
| `SSH_HOST` | `8.219.125.0` |
| `SSH_USER` | `root` |
| `SSH_PRIVATE_KEY` | private half of the deploy key (public half is in `/root/.ssh/authorized_keys`) |
| `SSH_PORT` | optional, defaults to `22` |

Rolling back is `git revert` + push (the workflow redeploys), or on the server
`docker tag <previous-image> maxx-storefront:latest && docker compose -f docker-compose.prod.yml up -d`.

### Backend CORS for the container

The container is served from its own origin, so it must be allowed by the Medusa
backend (`STORE_CORS`, `AUTH_CORS` in the backend env), e.g.:

```
STORE_CORS=http://localhost:8080,https://shop.example.com
AUTH_CORS=http://localhost:8080,https://shop.example.com
```

Then restart the Medusa process. TLS/HTTP→HTTPS redirection belongs in the
reverse proxy in front of the container (nginx speaks plain HTTP on `8080`).

## Deploying to Netlify

The site is built from the GitHub repo (`htetwaiyanDB/Maxx_frontend`, branch `main`),
so **only pushed commits are deployed** — uncommitted local changes never reach Netlify.

- Live site: <https://motorcycledemo.netlify.app> (spelling: motor**cycle**demo)
- `netlify.toml` at the repo root defines `command = "npm run build"`,
  `publish = "dist"`, Node 20, the SPA rewrite to `/index.html` and asset caching.
  If you ever set these manually in the Netlify UI instead, they must match.

### Environment variables (Netlify UI → Site configuration → Environment variables)

`.env` is git-ignored, so nothing is inherited from the local machine. Set:

| Variable | Notes |
| --- | --- |
| `VITE_MEDUSA_BACKEND_URL` | **Public https URL** of the deployed Medusa backend. Do not ship `http://localhost:9000` — a browser will block it as mixed content and the storefront will show empty/error states. |
| `VITE_MEDUSA_PUBLISHABLE_KEY` | Publishable key of the deployed backend |
| `VITE_SUPPORT_PHONE` | Optional, `+959…` format |

Vite inlines `VITE_*` values at build time, so change a variable → trigger a new deploy.

`netlify.toml` already sets all three for the build; the key can go there too or in the UI.
A missing value does **not** break the build by itself: the app falls back to
`http://localhost:9000` and the deployed page fails with
`net::ERR_CONNECTION_REFUSED` (or `ERR_CONNECTION_CLOSED`) on `/store/regions` while every
Netlify asset still loads. The build command therefore starts with `npm run check:env`,
which prints the values the build will inline and **fails the build on Netlify** when one
is missing, is still `pk_...`, or points at localhost. Look for that block at the top of
the deploy log:

```
Environment check (Netlify build)
  VITE_MEDUSA_BACKEND_URL      https://apimedusa.winterarc.asia
  VITE_MEDUSA_PUBLISHABLE_KEY  pk_24a99…104a
  VITE_SUPPORT_PHONE           +959974880709
PASS all build-time variables are usable
```

Quick sanity check after setting them:

```powershell
npm run check:api
# custom origins: $env:CHECK_ORIGINS="http://localhost:5173,https://your-site.netlify.app"; npm run check:api
```

The script prints PASS/FAIL for `/health`, regions, categories, products, the optional
MaxX routes, and the CORS preflight of each `CHECK_ORIGINS` entry.

### Reading the publishable key when the Admin UI shows `undefined`

The Admin UI's copy button sometimes yields an empty/`undefined` value, and on this
backend the reason is identifiable: the UI calls `/admin/publishable-api-keys`, which
answers **404** here. The real route is `/admin/api-keys`. Ask the API directly instead
(credentials are used once and never stored):

```powershell
npm run admin:keys -- --email admin@winterarc.asia --password 'your-password'
# create a fresh key, and link it to a sales channel:
npm run admin:keys -- --email admin@winterarc.asia --password 'your-password' \
  --create "MAX-X Storefront" --link-channel "Maxx Moto"
```

With exactly one sales channel on the backend the script links it automatically — a
publishable key **must** be linked to a sales channel, otherwise `/store/products`
fails with `Publishable key needs to have a sales channel configured` and the storefront
shows an empty catalog.

The last line it prints is ready to paste into `.env` (and it is already set in
`netlify.toml` for the Netlify build):


```
VITE_MEDUSA_PUBLISHABLE_KEY=pk_…
```

`MEDUSA_ADMIN_EMAIL` / `MEDUSA_ADMIN_PASSWORD` can be set in `.env` to avoid typing them.

### CORS on the Medusa backend

The store API only answers browser requests from origins listed in the backend's
`STORE_CORS`. Today `https://apimedusa.winterarc.asia` allows `http://localhost:5173`,
`http://localhost:8000` and itself, but **not** the Netlify origin, so the live site would
fail every request. On the server set (comma separated, no spaces, no trailing slash):

```
STORE_CORS=http://localhost:5173,https://motorcycledemo.netlify.app
AUTH_CORS=http://localhost:5173,https://motorcycledemo.netlify.app
ADMIN_CORS=https://apimedusa.winterarc.asia
```

then restart the Medusa process (or redeploy the container).

### Troubleshooting "This site can't be reached / ERR_CONNECTION_CLOSED"

`*.netlify.app` resolves to Netlify's CDN for *any* subdomain, so DNS never reveals the
problem. Netlify answers plain HTTP with the truth:

```powershell
curl.exe -sS -o NUL -w "%{http_code}`n" http://motorcycledemo.netlify.app   # 301 -> site exists
curl.exe -sS -o NUL -w "%{http_code}`n" http://motocycledemo.netlify.app    # 404 -> no such site
```

A `404` from `Server: Netlify` means the subdomain is not assigned to a site; browsers then
fail the TLS handshake and report `ERR_CONNECTION_CLOSED` instead of a Netlify 404 page.
Check the exact name under Netlify → Site configuration → Domain management, and use plain
HTTP to test a hostname when HTTPS misbehaves.

## Notes

- `node_modules/`, `dist/`, build caches, `scripts/.tmp/` and `.env` are git-ignored; `.env.example` is the committed template.
- `src.zip` is a local archive of `src/` and is not tracked.
- Language choice, the guest cart id, wishlist, checkout defaults, voucher code and the
  orders placed on the device are stored in `localStorage`. No phone number, OTP code or
  credential is stored there beyond the existing customer session token.

