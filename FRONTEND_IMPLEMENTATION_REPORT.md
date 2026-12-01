# Frontend Implementation Report

Project: MaxX Moto storefront (`maxx-motocycle-frontend`)
Date: 2026-11-29
Backend used for contract verification: `..\maxx-medusa-backend\apps\backend` (read **only**, never modified)

## 1. Summary

The project was not rebuilt. The existing design system (`styles.css`, `checkout.css`,
`locale.css`, fonts, colours, hero, category panel, product card styling) is unchanged and all
working features were kept. `App.tsx` was decomposed into providers, layout, components and
pages, and the missing customer journey was implemented against the real backend contracts —
most importantly the **MaxX order workflow** (`POST /store/maxx/checkout`), which the old code
never called.

Verification commands that actually pass:

```
npm run build        # tsc -b && vite build → 1615 modules, dist/assets/index-*.js 280.55 kB (gzip 86.39 kB)
npm run test:logic   # 6/6 logic test groups pass
npm run test:render  # 7/7 routes render without crashing
```

The backend was **not running** during this work (`http://localhost:9000` timed out), so no
live API call could be exercised. Everything below is either verified by the compiler/tests or
stated as pending live verification in `TEST_RESULTS.md`.

## 2. What already existed (preserved)

| Area | Kept behaviour |
| --- | --- |
| Phone OTP | `requestPhoneOtpCode` / `verifyPhoneOtpCode`, resend cooldown, error-code translation, token persistence |
| Medusa cart | `createCart`, `addCartLineItem`, shipping options, payment providers, `completeCart`, `initCartPaymentSession` (functions retained even though the checkout UI no longer uses the Medusa-native path) |
| Catalog | Medusa product fetch with `*variants.calculated_price`, best-seller detection, image carousel |
| Design | Header/utility bar/hero/benefits/brands/newsletter/footer, cart drawer, Burmese typography |
| Tooling | `vite`, `tsc -b`, Tailwind pipeline, no new runtime dependency |

## 3. What changed

### 3.1 Architecture
- `src/App.tsx`: 979 lines → 137-line shell (providers + layout + route switch).
- New folders: `components/{common,layout,product,cart,checkout}`, `contexts`, `features/orders`,
  `hooks`, `pages`, `types`.
- `src/i18n.ts` rewritten as a typed dictionary: `Dictionary = typeof my` and `en: Dictionary`
  enforce key parity at compile time; adds order/payment/delivery status labels,
  `fillTemplate`, `categoryLabel`, and Burmese copy for every new screen.
- `src/lib/maxx-api.ts`: every existing export kept; added typed catalog/cart/order functions and
  an extra-headers argument on `storePost` (for `x-idempotency-key`).
- `src/lib/router.ts`: dependency-free pathname router (`/`, `/products`, `/product/:id`,
  `/finder`, `/orders`, `/orders/:id`, `/wishlist`) with `pushState`/`popstate` and hash scrolling.
- `src/data/products.ts` deleted — an unused `Product` type plus a duplicate `formatPrice`,
  superseded by `src/types/maxx.ts` and `src/lib/format.ts` (verified no references).

### 3.2 Burmese-first
- Language defaults to `my`, persisted in `localStorage`, `document.documentElement.lang` set.
- All customer-facing text lives in `i18n.ts`: header, search, filters, sort, product page, cart,
  checkout, OTP, confirmation, Viber, orders, after-sales, wishlist, empty/error states.
- Order/payment/delivery statuses have their own Burmese tables (`orderStatusLabels`,
  `paymentStatusLabels`, `deliveryStatusLabels`).
- Backend error codes → Burmese/English text in `src/lib/errors.ts` (OTP, MaxX checkout,
  after-sales, network). Raw `CODE_ONLY` strings are never rendered.

### 3.3 Catalog, search, filters, sort
- `src/lib/catalog.ts` maps Medusa products to `ProductView` (variants, option values, SKU, stock,
  discount, brand from `metadata.brand`/collection, categories) and caches pages (`limit=100`
  loop, 500-product cap, 60 s TTL, shared in-flight promise).
- Catalog page: debounced (300 ms) backend `q` + `category_id` + `order=-created_at` for newest,
  plus client-side SKU/brand/price/stock/discount filters and price/popularity sort; URL stays in
  sync (`?q=&category=`), clear-filters, empty/error/skeleton states.

### 3.4 Product detail
New `/product/:id` page: 4-image gallery with thumbnails and fallback, SKU, brand, category,
description (tag-stripped), option selectors with unavailable combinations disabled, stock labels
(in stock / N left / sold out / confirm with shop), quantity stepper limited by stock, applicable
quantity tier from `GET /store/maxx/pricing` (debounced, labelled "confirmed when the order is
created"), add to cart, wishlist toggle, support/Viber card.

### 3.5 Cart
- Real guest cart in Medusa: `POST /store/carts` on first add, cart id persisted, reloaded on mount,
  recreated when missing/completed, serialized mutations, quantity stepper capped by stock.
- Drawer lines show image, title, SKU, variant, unit price, line total, stock warning, remove with a
  confirmation dialog; totals come from the Medusa cart (`item_subtotal`, `discount_total`, `total`);
  the delivery fee is explicitly "confirmed on Viber".
- Voucher: code input, stored locally, sent to checkout; no discount amount is displayed before the
  backend verifies it.

### 3.6 OTP and cart merge
`AuthProvider` sends the cart id with `verifyPhoneOtpCode`, so the backend's
`mergeGuestCartWorkflow` transfers the guest cart (`cart_transferred`); the cart is refreshed and
never cleared. Shows an expiry countdown (`expires_in_seconds`), resend gate
(`resend_after_seconds`), change-phone action, and maps every documented OTP error code.

### 3.7 Checkout and order creation
- Minimal-information flow: `OTP → details → review → confirmation`.
- Details: name/shop, **read-only verified phone**, Region/State dropdown, Township text, delivery
  preference (`bus_gate` / `direct_delivery` / "help me choose"), optional note. No house number,
  street, ward, bus-gate, branch, email or password is collected.
- Review: cart lines, quantities, unit/line prices, voucher status, delivery-fee status, confirmation
  statement.
- Submit: `cart.revalidate()` (server cart + catalog stock) → `POST /store/maxx/checkout` with a stable
  `x-idempotency-key`; duplicate submits blocked; `401` / `PHONE_VERIFICATION_REQUIRED` returns the
  user to the OTP step.
- Confirmation: order `display_id`, copy action, items, totals, statuses, next steps,
  `getViberHandoff(display_id)` Viber CTA only after the order exists, backend fallback message and
  support phone, delivery-charge notice. The cart id is dropped afterwards because the backend stamps
  the cart with `maxx_order_id` (reusing it would replay the order).

### 3.8 Orders, tracking, reorder, after-sales
- Orders created on the device are stored **without the phone number** and listed under `/orders`,
  clearly labelled as device-local (the server history API is missing).
- Detail view: order/payment/delivery statuses separately, 6-step timeline, items with price snapshot
  + SKU, totals, delivery region/township/preference, dispatch/tracking details when present,
  "last updated" stamp, support links.
- Reorder uses **current** catalog variants and stock, adds available lines, reports skipped ones.
- Cancel uses `POST /store/orders/:id/cancel`; the after-sales form submits
  `POST /store/orders/:id/after-sales` with the 5 supported case types.
- Profile card: verified phone, customer name, saved motorcycle brand, sign out.

### 3.9 Motorcycle finder
`/finder` loads brands from `GET /store/maxx/brands`, compatibility rows from
`GET /store/maxx/compatibility?brand_id=…`, resolves them with `/store/products?id[]=…`, and shows
`is_guaranteed` truthfully. The brand choice is saved on the device. Model/year/variant steps are
explicitly reported as unavailable (no store route) instead of being hardcoded.

### 3.10 UI/UX and accessibility
Skeletons (cards, product, gallery), empty and error states with retry, single-slot toast with an
error tone, confirmation dialog for removal/cancel, focus-visible styles, `aria-live` on async
regions, `aria-pressed` on toggles, escape-to-close drawer, sticky cart summary and order actions on
mobile, responsive grids at 1100/700/380 px, reduced-motion handling.

## 4. Files

**Created (source):** `src/app.css`, `src/types/maxx.ts`, `src/lib/{catalog,router,storage,errors,format}.ts`,
`src/hooks/useCatalog.ts`, `src/data/myanmar.ts`,
`src/contexts/{Language,Toast,Wishlist,Orders,Cart,Auth}Context.tsx`,
`src/components/common/{States,QuantityStepper,ConfirmDialog}.tsx`,
`src/components/layout/{SiteHeader,SiteFooter}.tsx`, `src/components/product/ProductCard.tsx`,
`src/components/cart/CartDrawer.tsx`, `src/components/checkout/{CheckoutFlow,OrderConfirmation}.tsx`,
`src/features/orders/AfterSalesForm.tsx`,
`src/pages/{HomePage,CatalogPage,ProductPage,FinderPage,OrdersPage,WishlistPage}.tsx`.

**Created (tooling/docs):** `scripts/{smoke-render.mjs,logic-tests.mjs,ssr-entry.tsx,logic-entry.ts}`,
the six report files listed in `Final report` below.

**Modified:** `src/App.tsx`, `src/main.tsx`, `src/i18n.ts`, `src/lib/maxx-api.ts`, `README.md`,
`package.json` (two test scripts), `.gitignore` (`scripts/.tmp/`).

**Deleted:** `src/data/products.ts` (dead code, no references).

**Totals:** 41 source files, 6,994 lines of `.ts/.tsx/.css` under `src/` + `scripts/`.

## 5. API functions used

Existing (unchanged): `requestPhoneOtpCode`, `verifyPhoneOtpCode`, `getCurrentCustomer`,
`getMotorcycleBrands`, `getProductCompatibility`, `getQuantityPriceTier`, `getViberHandoff`,
`getStoreRegion`, `createCart`, `addCartLineItem`, `getAuthToken/saveAuthToken/clearAuthToken`,
`normalizeMyanmarPhone`, `updateCart`, `getCartShippingOptions`, `setCartShippingMethod`,
`getPaymentProviders`, `initCartPaymentSession`, `completeCart`, `signInCustomer`, `registerCustomer`.

Added: `getStoreProducts`, `getStoreProduct`, `getStoreProductsByIds`, `getStoreCategories`,
`getCart`, `updateCartLineItem`, `deleteCartLineItem`, `createMaxxOrder`, `submitAfterSalesCase`,
`cancelMaxxOrder`.

## 6. Remaining issues

1. **No live backend run** — every API call is unexecuted in this environment (see `TEST_RESULTS.md`).
2. Order history/tracking, voucher preview, tier listing, motorcycle models, township data,
   wishlist sync, profile update and refunds are **blocked by missing endpoints**
   (`BACKEND_CHANGES_REQUIRED.md`); the UI says so instead of faking it.
3. Quantity-tier prices are shown for the current quantity only (no tier-table endpoint) and the cart
   total is the Medusa cart total; the charged tier price is confirmed by the order response.
4. `MAXX_APPLY_TIER_PRICING` is a backend flag: when off, the order charges cart prices while the
   product page still shows the tier estimate with the "confirmed at order time" note.
5. The Medusa-native `completeCart` checkout path is no longer reachable from the UI (kept in the API
   layer). Confirm with the client that the MaxX workflow is the only order path.
6. Device-local order history is capped at 25 orders and does not survive a cleared browser.

## Final report set

`FRONTEND_IMPLEMENTATION_REPORT.md` (this file), `FRONTEND_REQUIREMENTS_STATUS.md`,
`API_INTEGRATION_GAP_REPORT.md`, `BACKEND_CHANGES_REQUIRED.md`, `CLIENT_DECISIONS_REQUIRED.md`,
`TEST_RESULTS.md`, plus the Phase 1 audits (`FRONTEND_AUDIT_REPORT.md`,
`FRONTEND_REQUIREMENTS_GAP_ANALYSIS.md`, `FRONTEND_IMPLEMENTATION_PLAN.md`).
