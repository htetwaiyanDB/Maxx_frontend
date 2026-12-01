# MaxX Moto Frontend — Audit Report

Audit date: 2026-11-29
Scope: `maxx-motocycle-frontend` (React 18 + TypeScript 5.6 + Vite 5, Medusa.js v2 store API, custom MaxX routes).
Backend inspected for contract verification: `..\maxx-medusa-backend\apps\backend` (read-only, not modified).

## 1. Inventory of the audited code

| File | Lines | Purpose |
| --- | --- | --- |
| `src/App.tsx` | 979 | Single component: utility bar, header, homepage hero, catalog list, cart drawer, 5-step checkout, footer, toast |
| `src/main.tsx` | 9 | React root, imports `styles.css`, `checkout.css`, `locale.css` |
| `src/lib/maxx-api.ts` | 302 | Fetch wrapper + OTP, brands, compatibility, pricing, cart, shipping, payment, `completeCart`, Viber handoff |
| `src/i18n.ts` | 36 (long single lines) | `translations` (my/en), `categoryLabels`, `productTranslations` |
| `src/data/products.ts` | 15 | `Product` type + `formatPrice` |
| `src/styles.css` | 16 lines (minified) | Tailwind entry + all layout styles |
| `src/checkout.css` | 1 line (minified) | Cart drawer + checkout styles |
| `src/locale.css` | 4 lines (minified) | Burmese font/typography overrides |
| `index.html` | 16 | `lang="my"`, Noto Sans Myanmar + DM Sans fonts |

No `components/`, `pages/`, `hooks/`, `contexts/`, `types/`, `utils/` folders exist. No router library, no state library, no test runner, no ESLint config, no CI.

## 2. Architecture findings

1. `App.tsx` mixes data fetching, 40+ `useState` hooks, cart maths, OTP, shipping options, payment sessions, order placement and every UI section. It is not reusable or testable.
2. Routing is a single hard check — `src/App.tsx:57` `const isCatalogPage = window.location.pathname.replace(/\/$/, '') === '/products'`. There is no product detail route, no orders route, no wishlist route, and navigation uses `window.location.href` (full reload) at lines 626, 656, 693.
3. Customer-facing strings are hardcoded in JSX (`App.tsx:634-743`, 758-975). The Burmese/English `checkoutText` map (`App.tsx:65-139`) and `otpErrorText` map (`App.tsx:140-170`) are inline objects inside the component, so they are recreated on every render and cannot be reused.
4. Product fetching is inline `fetch` inside `useEffect` (`App.tsx:207-269`) instead of the shared API layer; it duplicates `storeHeaders` logic and only loads the first 100 products (`limit: '100'`) with no pagination.
5. Language is `useState<Language>('my')` (`App.tsx:63`) — Burmese is the initial value but is **never persisted**; a refresh resets to Burmese and loses the English choice. There is no `localStorage` at all in the app.
6. `productTranslations`/`categoryLabels` (`src/i18n.ts:16-36`) are keyed by local seed ids (`full-face-helmet`, …) that never match Medusa product ids, so Burmese product name/category translation silently falls back to English for every real product.
7. Cart state is `Record<productId, quantity>` in memory (`App.tsx:177`); `resetCartSession()` (line 326) throws away the Medusa cart on every quantity change, and nothing is persisted — refresh or navigation empties the cart.
8. The Medusa cart is only created at checkout (`prepareCheckoutCart`, `App.tsx:428-445`) and rebuilt item-by-item with `addCartLineItem`. No cart is created for guests, so the backend's guest-cart merge cannot be exercised.
9. Checkout is a Medusa-native flow: address with house number/street/postal, shipping options, payment providers, `completeCart` (`App.tsx:447-579`). This contradicts the client's minimal-information checkout and never calls the MaxX order workflow.
10. OTP flow exists and is correctly wired (`requestPhoneOtpCode`, `verifyPhoneOtpCode`, resend countdown, error-code translation, token persistence) — this is the strongest existing feature. However `verifyPhoneOtpCode` is called without `cartId` (`App.tsx:413`), so `cart_transferred` is always `null` and the guest cart is never merged.
11. `getMotorcycleBrands()` is used only to render marketing brand tiles (`App.tsx:271-277`). `getProductCompatibility` and `getQuantityPriceTier` are exported but **never called** by any component.
12. Product detail does not exist: images use a small carousel inside the grid card (`App.tsx:729-739`), no description, SKU, brand page, options/variants, stock label, or tier pricing.
13. Search/filter is title/category/brand substring matching on the client (`App.tsx:308-316`) with no SKU, price, stock or discount filters, and no sort control at all (the `t.sortBy`, `t.priceLow`, `t.newest` strings are unused).
14. Cart totals are computed client-side from `products` (`cartSubtotal`, `App.tsx:306`); the Medusa cart totals are only shown after the cart exists.
15. Auth token is stored via `saveAuthToken` in `localStorage` (`maxx-api.ts:56-78`) — a customer JWT in `localStorage` is the existing convention; it is the only persisted value.
16. Accessibility baseline: labels exist for checkout inputs, `aria-label`s on icon buttons, `aria-modal` on the drawer, focus-visible outlines in CSS. Weak points: no focus trap in the drawer, no `aria-live` for async errors, search clear button label is English-only, and the toast is `role="status"` without dismissal timeout control.
17. Loading states are plain `<p>Loading products from Medusa…</p>` (`App.tsx:727`), no skeleton, no retry action. No empty state for the cart error path beyond text.
18. No confirmation dialog for destructive actions, no stock validation before submit, no duplicate-submit guard beyond `isPlacingOrder`, no idempotency key.

## 3. What works today (verified by build + code reading)

- `npm run build` (`tsc -b && vite build`) passes: 1586 modules, `dist/assets/index-*.js` 202.62 kB (gzip 65.11 kB).
- Medusa products load, are mapped into cards with image carousel and best-seller detection.
- Phone OTP request/verify/resend with backend error codes translated to Burmese.
- Medusa cart creation, line items, shipping options, payment provider selection, `completeCart` order placement.
- Burmese typography via `html[lang="my"]` rules in `locale.css` and the `Noto Sans Myanmar` webfont.

## 4. Environment

- `VITE_MEDUSA_BACKEND_URL`, `VITE_MEDUSA_PUBLISHABLE_KEY` are the only env vars (`.env`, `.env.example`).
- `node v26.13.1`, `npm 11.20.0`. Scripts: `dev`, `build`, `preview`. **No `lint`, no `test`.**
- Git repo tracks 20 files on `main`; worktree clean before this work started.

## 5. Risk notes

- The MaxX custom checkout (`POST /store/maxx/checkout`) requires a customer Bearer token **whose phone is verified** and an `x-idempotency-key` header. Any checkout rewrite must call it after OTP, otherwise orders are never stored in `maxx_order` and Viber handoff cannot work.
- `MAXX_APPLY_TIER_PRICING` gates whether tier prices are charged; the frontend must not present tier prices as charged prices when the flag is off.
- There is no store endpoint to list a customer's orders or to fetch a single order, so "My Orders"/tracking cannot be fully server-backed today (see `API_INTEGRATION_GAP_REPORT.md`).
- The Medusa-native `completeCart` path cannot be kept as the primary checkout: the MaxX workflow does not use Medusa shipping methods or payment sessions, and the client explicitly wants delivery fees "to be confirmed".
