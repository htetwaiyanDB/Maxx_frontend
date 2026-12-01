# Test Results

Date: 2026-11-29
Environment: Windows, Node v26.13.1, npm 11.20.0, Vite 5.4.21.
Backend: `http://localhost:9000` was **not running** (connection timed out), so the documented
customer scenarios could not be executed against the live API. Everything actually executed is
recorded below with its real output; everything not executed is marked as such.

## 1. Commands executed

### 1.1 Type-check + production build — PASS

```
> ce-storefront@0.1.0 build
> tsc -b && vite build

vite v5.4.21 building for production...
✓ 1615 modules transformed.
dist/index.html                   0.90 kB │ gzip:  0.55 kB
dist/assets/index-CNckcfq0.css   61.85 kB │ gzip: 12.78 kB
dist/assets/index-B_fZ3SVS.js   280.55 kB │ gzip: 86.39 kB
✓ built in 6.39s
```

`tsc -b` runs with `strict`, `noUnusedLocals`, `noUnusedParameters`; zero errors.
(Baseline before the work: 1586 modules, 202.62 kB JS.)

### 1.2 Logic tests — PASS 6/6

```
npm run test:logic

PASS maps a Medusa product to the storefront view model
PASS matches a variant to the selected option value
PASS parses the storefront routes
PASS normalises Myanmar phone input to E.164
PASS fills templates and formats MMK
PASS maps backend error codes to customer text
ALL LOGIC TESTS PASSED
```

Coverage of the assertions:

| Group | Checks |
| --- | --- |
| Product mapping | brand from `metadata.brand`, category name, `calculated_price` amount/original, image de-duplication, primary SKU, best-seller tag, option values, variant option values, `inStock`, managed inventory sum |
| Variant matching | M/L selection resolves the right variant, unknown value resolves `null`, empty selection falls back to the first variant |
| Routing | `/`, `/products/`, `/product/:id`, `/orders`, `/orders/:id`, `/finder`, `/wishlist` |
| Phone | Myanmar digits `၀၉ ၁၂၃ ၄၅၆ ၇၈၉`, `09…`, `+95…`, `959…` → `+959123456789` |
| Formatting | `{count}` templates, missing placeholder stays literal, MMK `ကျပ်`/`Ks`, thousands separator |
| Errors | Burmese vs English mapping for `PHONE_VERIFICATION_REQUIRED`, unknown code falls back, `TypeError` → network message |

### 1.3 Render smoke test — PASS 7/7

```
npm run test:render

PASS / — 16796 bytes
PASS /products — 8666 bytes
PASS /product/smoke-product — 5489 bytes
PASS /orders — 6329 bytes
PASS /orders/MAXX-000000-AAAAAA — 5738 bytes
PASS /wishlist — 6140 bytes
PASS /finder — 6872 bytes
ALL ROUTES RENDERED
```

Each route was rendered through `react-dom/server` with stubbed browser globals and asserted to
contain the header, the footer, Burmese script (Burmese-first default) and a non-trivial DOM. Every
route also has to contain the support hotline as a `tel:+959974880709` link **and** the Burmese display
string `၀၉-၉၇၄ ၈၈၀ ၇၀၉`, so a wrong or missing number fails the test. This proves the provider wiring,
routing, i18n dictionary and page components render without throwing. Effects do not run in SSR, so
this does **not** cover data fetching.

### 1.4 SPA route fallback — PASS

`npx vite preview --port 4173` then HTTP GET on every path:

```
/        -> 200
/products -> 200
/product/test-id -> 200
/orders  -> 200
/wishlist -> 200
/finder  -> 200
```

Confirms pathname routing works with the Vite server; production hosting needs the same rewrite.

### 1.5 Lint / unit-test runner

No `lint` or `test` script exists in `package.json` (and no ESLint config or test runner is
installed), so `npm run lint` / `npm run test` could not be run. Instead:
`tsc -b` (strict) + the two harnesses above were used, and two npm scripts were added:
`test:logic`, `test:render`.

## 2. Scenario matrix from the brief

Legend: **Executed** = ran in this environment · **Static** = code path reviewed and/or covered by the
logic/render harnesses · **Blocked** = needs the backend.

| # | Scenario | Status | Evidence / what remains |
| --- | --- | --- | --- |
| 1 | Guest browses homepage without login | Static + render test | `/` renders without auth; catalog fetch path reviewed (no auth header) |
| 2 | Find compatible products for a motorcycle | Static | finder → brands → compatibility → products; needs live data to confirm rows |
| 3 | Product detail images/attributes/stock/tiers | Static + logic test | mapping/stock/tier logic tested; live payload not verified |
| 4 | Add to cart, refresh, cart intact | Static | cart id persisted in `localStorage`, cart reloaded on mount; needs live Medusa cart |
| 5 | Apply valid voucher, see discount | Blocked | requires `POST /store/maxx/checkout` (no preview endpoint) |
| 6 | Start checkout, verify OTP, cart intact | Static | `verifyPhoneOtpCode({cartId})` sends the cart id; `cart_transferred` refreshes the cart |
| 7 | Enter name, phone, region, township, delivery preference | Static + logic test | form validation + region list; `MAXX_REGION_REQUIRED`/`MAXX_TOWNSHIP_REQUIRED` mapped |
| 8 | Review and submit order | Static | review + `createMaxxOrder` payload matches the route contract |
| 9 | Order saved before Viber opens | Static | Viber CTA only renders after the order response |
| 10 | Viber cannot open → order still saved, ID copyable | Static | copy uses `copyable_text`; fallback message + support phone rendered |
| 11 | View My Orders and status | Static + render test | `/orders` + `/orders/:id` render from the stored payload |
| 12 | Reorder with current price/stock | Static | reorder resolves current catalog variants, skips out-of-stock |

## 3. Edge cases required by the brief

| Case | Status | How it behaves now |
| --- | --- | --- |
| API failures (catalog) | Static + render test | `useCatalog` keeps previous data, shows `ErrorState` with retry when nothing loaded |
| API failures (cart) | Static | `CartContext` shows a toast + inline error, keeps the local cart id unless the cart is gone |
| Invalid OTP | Static | `OTP_INVALID_CODE` → Burmese text, input kept |
| Expired OTP | Static | `OTP_EXPIRED`, `expires_in_seconds` countdown reaches 0, resend gate enforced |
| Invalid voucher | Static | order-time error code `VOUCHER_NOT_FOUND` mapped; no discount ever shown before the response |
| Out-of-stock product | Static | card add disabled, product page shows "sold out", cart quantity capped by inventory |
| Price changes | Static | cart is re-fetched from Medusa before submit; totals come from the server |
| Duplicate checkout attempts | Static | submit lock + stable `x-idempotency-key`; backend replays the existing order |
| Empty cart | Static + render test | cart drawer empty state; checkout submit blocked with `MAXX_CART_EMPTY` mapping |
| Missing product images | Static | `product-image-fallback` block in cards and gallery |
| Long Burmese product names | Static | `overflow-wrap`, flexible grid, `h3` line clamp in existing CSS |
| Browser refresh / navigation | Static + render test | cart id, language, wishlist, profile defaults, device orders all restored from `localStorage` |
| Mobile responsiveness | Static only | breakpoints at 1100/700/380 px added; **not verified on a device** |
| Keyboard / screen reader basics | Static only | labels, `aria-live`, `aria-pressed`, Escape to close, focus-visible; no automated a11y run |

## 4. Not verified (must be done with a live backend)

1. `POST /store/maxx/checkout` happy path (201, `display_id`, statuses) and replay path.
2. Guest-cart merge after OTP (`cart_transferred: true`) and that quantities/variants survive.
3. `GET /store/orders/:id/viber-handoff` with `VIBER_HANDOFF_ENABLED=true` and a real deep link.
4. Real Medusa cart totals/discounts and the `fields` selection used for products (a 400 falls back
   to the previous field set automatically — confirm which one the backend accepts).
5. `POST /store/orders/:id/cancel` and `POST /store/orders/:id/after-sales` with a real order id.
6. Tier pricing behaviour with `MAXX_APPLY_TIER_PRICING` on/off.
7. Visual check on a 360 px phone and a tablet, plus Burmese line wrapping with real product names.

## 5. How to run the full scenario pass

```powershell
# 1. backend (separate repo, not modified)
cd ..\maxx-medusa-backend\apps\backend
npm run dev                     # http://localhost:9000

# 2. frontend
cd ..\..\..\maxx-motocycle-frontend
npm run dev                     # http://localhost:5173

# 3. follow the 12 scenarios, then re-run the automated checks
npm run build
npm run test:logic
npm run test:render
```

Notes for the live pass:

- With `OTP_PROVIDER=mock`, the code is printed in the backend log as `[MOCK OTP] …`; it is never
  returned by the API and never displayed in the storefront.
- Place at least two orders to verify the idempotency replay (`replayed: true`) by retrying the same
  checkout request.
- Check `localStorage` after an order: `maxx.orders` must not contain a phone number.
