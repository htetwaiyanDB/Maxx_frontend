# Maxx_frontend

MAXX Moto storefront frontend — a Burmese/English single-page shop UI built with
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

## Environment variables

Create a `.env` file in the project root (it is git-ignored):

| Variable | Description |
| --- | --- |
| `VITE_MEDUSA_BACKEND_URL` | Base URL of the Medusa backend, no trailing slash (local: `http://localhost:9000`, deployed: `https://apimedusa.winterarc.asia`) |
| `VITE_MEDUSA_PUBLISHABLE_KEY` | Publishable API key from Medusa Admin → Settings → Publishable API keys |
| `VITE_SUPPORT_PHONE` | Optional. Storefront hotline / Viber number in E.164, defaults to `+959974880709` |

## Scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the Vite dev server with HMR |
| `npm run build` | Type-check (`tsc -b`) and build to `dist/` |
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
  --create "MAXX Storefront" --link-channel "Maxx Moto"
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

