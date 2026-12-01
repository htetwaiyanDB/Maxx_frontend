# Frontend Requirements Status (after implementation)

Legend: **Done** = implemented and wired to the real API · **Done (device)** = implemented but the
record lives on the device because no backend endpoint exists · **Partial** = implemented with a
documented limitation · **Blocked** = needs a backend endpoint · **Decision** = needs the client.

Verified by: `npm run build`, `npm run test:logic`, `npm run test:render`. Live API calls were not
executed because the backend was offline (see `TEST_RESULTS.md`).

## A. Burmese-first

| Requirement | Status | Where |
| --- | --- | --- |
| Burmese default | Done | `LanguageProvider` (`localStorage` fallback `my`), `index.html lang="my"` |
| English via toggle | Done | utility bar toggle, persisted |
| All customer-facing text translated | Done | `src/i18n.ts` (~330 keys, `en: Dictionary` parity) |
| Buttons, forms, validation, notifications, order statuses, OTP instructions | Done | `i18n.ts` + `lib/errors.ts` (codes) + status tables |
| Language persists across refresh | Done | `maxx.language` |
| No hardcoded strings in components | Done | components read `t.*` only |
| Burmese fonts render | Done | unchanged `locale.css` + Noto Sans Myanmar |
| Mobile sizes tested | Partial | responsive CSS added; **not run on a device** (no browser here) |

## B. Homepage

| Requirement | Status | Where |
| --- | --- | --- |
| Search bar | Done | `SiteHeader` → `/products?q=` |
| Motorcycle finder shortcut | Done | finder teaser → `/finder` |
| Product categories | Done | backend categories in panel + dropdown |
| Promotions | Partial | static promo strip (`i18n`); no promotion API used |
| Popular / featured products | Done | best sellers then featured/popular grid |
| Cart icon with count | Done | `CartContext.itemCount` |
| My orders / account access | Done | header account → `/orders` with profile card |
| Support / Viber contact | Done | support band + product page + orders + mobile help |
| Guest browsing | Done | no auth gate |

## C. Search, filter, sort

| Requirement | Status | Where |
| --- | --- | --- |
| Search by name/keyword | Done | backend `q` (debounced 300 ms) |
| Search by SKU | Done | client-side over fetched `variants.sku` |
| Search by brand | Done | brand filter + text includes brand |
| Search by motorcycle model | Blocked | needs `GET /store/maxx/motorcycle-models` (brand-level finder works) |
| Category / subcategory | Partial | all categories listed (parent + child); no tree UI |
| Compatibility filter | Partial | finder page by brand; product-side filter needs a compatibility endpoint by product |
| Price range | Done | min/max inputs |
| In-stock | Done | catalog stock from `inventory_quantity` |
| Discounted | Done | `calculated_price.original_amount > calculated_amount` |
| Sort recommended/newest/popularity/price | Done | newest via backend `order`, others client-side |
| Backend filtering + pagination | Done | `q`/`category_id`/`order` + `limit`/`offset` loop (500 cap) |
| Filter state synced with URL | Done | `?q=&category=` + popstate |
| Clear filters + empty state | Done | catalog page |
| Debounce / avoid extra requests | Done | 300 ms debounce + 60 s cache + in-flight dedupe |

## D. Motorcycle finder

| Requirement | Status | Where |
| --- | --- | --- |
| Brand selection from backend | Done | `GET /store/maxx/brands` |
| Model / year / variant steps | Blocked | no store route; UI states it explicitly |
| Compatible products | Done | `/store/maxx/compatibility?brand_id=` + product join |
| Never claim guaranteed compatibility | Done | `is_guaranteed` rendered as confirmed / not guaranteed |
| Browse without selecting | Done | normal catalog unaffected |
| Save motorcycle for repeat use | Done (device) | `maxx.motorcycle` (`{id,name}`), shown in profile card |

## E. Product detail

| Requirement | Status | Where |
| --- | --- | --- |
| Dedicated page `/product/:id` | Done | `ProductPage` |
| Name, SKU, brand | Done | product/variant data |
| Up to 4 images, loading + fallback | Done | gallery + `product-image-fallback` |
| Description | Done | tag-stripped description |
| Options / variants | Done | option selectors, unavailable values disabled, variant match |
| Price / promotional price | Done | `calculated_amount` + `original_amount` + discount badge |
| Stock availability | Done | in stock / N left / sold out / confirm with shop |
| Quantity selector + tier pricing | Partial | applicable tier for the chosen quantity (no tier table endpoint) |
| Compatible motorcycle info | Blocked | no compatibility lookup by product id; UI says to confirm with the shop |
| Add to cart / wishlist / support | Done | all three |
| Revalidate stock and price before checkout | Done | `cart.revalidate()` before `createMaxxOrder` |

## F. Cart and pricing

| Requirement | Status | Where |
| --- | --- | --- |
| Add / remove / increase / decrease | Done | `CartContext` (Medusa cart) |
| Image, name, SKU, variant, unit price, qty, line total | Done | `CartDrawer` (+ catalog enrichment for SKU/stock) |
| Stock availability per line | Done | stock warning when qty > inventory |
| Recalculate quantity pricing | Partial | cart total is Medusa's; tier estimate on the product page |
| Subtotal / discounts / voucher / delivery-fee status | Done | `checkout-totals` + delivery "confirmed on Viber" |
| Guest cart survives refresh / navigation / restart | Done | `maxx.cart.id` + server cart, recreated when stale |
| No sensitive data in localStorage | Done | cart id, language, wishlist, profile defaults, voucher, device orders (no phone) |
| Guest cart merged after OTP | Done | `verifyPhoneOtpCode({cartId})`, refreshes on `cart_transferred` |
| Merge errors keep the cart | Done | cart id untouched by auth; only refreshed |
| Voucher apply/remove/validate, never show unverified discount | Partial | code stored + sent to checkout; discount only from the order response (no preview API) |

## G. Authentication

| Requirement | Status | Where |
| --- | --- | --- |
| Guest browsing without auth | Done | — |
| Auth only when ordering | Done | checkout OTP step |
| Phone-only identification | Done | no email/password |
| Send / verify OTP via backend | Done | `requestPhoneOtpCode` / `verifyPhoneOtpCode` |
| Auto create/authenticate account | Done | backend session workflow |
| Resend OTP | Done | cooldown from `resend_after_seconds` |
| Change phone | Done | explicit action in the OTP and details steps |
| OTP expiry + retry info | Done | `expires_in_seconds` countdown, attempt errors mapped |
| Prevent repeated submission | Done | disabled while busy + stable idempotency key |
| Invalid OTP / network errors | Done | code map + `NETWORK` fallback |
| Preserve cart throughout | Done | cart id untouched, ownership transferred |
| No secrets in logs/UI | Done | OTP never echoed, no token logging |

## H. Checkout

| Requirement | Status | Where |
| --- | --- | --- |
| Name/shop name | Done | `profile.name` (`customer_name`) |
| Verified phone | Done | read-only `auth.verifiedPhone` |
| Region / State | Done (device list) | `src/data/myanmar.ts` (7 states + 7 regions + Nay Pyi Taw) |
| Township | Done (free text) | text input (no township dataset invented) |
| Delivery preference | Done | `bus_gate` / `direct_delivery` / "help me choose" (mapped, see decisions) |
| No house/street/ward/bus gate/branch fields | Done | only an optional note |
| No email or password | Done | removed from the flow |
| Items, qty, prices, discounts, voucher, subtotal, delivery status | Done | review step |
| Customer info + delivery preference in review | Done | review cards |
| Final confirmation statement | Done | `reviewStatement` |
| Searchable region/township dropdowns from backend | Blocked | no location API (client reference data used) |
| Revalidate stock/price/voucher before submit | Partial | stock + cart prices revalidated; voucher verifiable only at order creation |
| Prevent duplicate orders / idempotency | Done | `x-idempotency-key` + backend cart-stamp replay |

## I. Order creation and Viber

| Requirement | Status | Where |
| --- | --- | --- |
| Order saved before Viber | Done | Viber CTA rendered only after `createMaxxOrder` returns |
| Unique Order ID | Done | `display_id` (`MAXX-…`) |
| Confirmation page with summary + next steps | Done | `OrderConfirmation` |
| Copy Order ID | Done | clipboard uses `copyable_text` |
| Continue to Viber (existing API) | Done | `getViberHandoff(display_id)` → `viber_deep_link` |
| Fallback support contact | Done | backend `support_phone` / `fallback_message` + hotline |
| Viber failure keeps confirmation | Done | link only when enabled; error text otherwise |
| No duplicate orders from refresh/clicks | Done | submit lock + idempotency + cart-stamp replay |
| Delivery details/charges may need confirmation | Done | notices on cart, review, confirmation, orders |

## J. Wishlist, orders, reorder, profile

| Requirement | Status | Where |
| --- | --- | --- |
| Wishlist add/remove/page/empty/add-to-cart | Done (device) | `WishlistContext`, `WishlistPage`, product-card heart |
| Guest wishlist retained on device | Done | `maxx.wishlist` |
| Wishlist tied to account | Blocked | no wishlist API; UI states it |
| Order history + detail | Done (device) | `/orders`, `/orders/:id` from stored checkout payloads |
| Separate order/payment/delivery status | Done | status chips + labels |
| Status timeline | Done | 6-step timeline from `order_status` |
| Dispatch / carrier receipt info | Partial | rendered when present in the payload (populated by admin) |
| Reorder with current price/stock | Done | current catalog variants, skipped items reported |
| Profile (name, phone, saved orders, motorcycle) | Done (device) | `ProfileCard` |

## K. Tracking and after-sales

| Requirement | Status | Where |
| --- | --- | --- |
| Order tracking by account/order id | Blocked | no single-order read endpoint; device snapshot shows last known statuses |
| Tracking privacy (no phone/address) | Done | phone stripped from device orders, never rendered |
| After-sales: wrong/damaged/missing/undelivered/return | Done | `AfterSalesForm` → `POST /store/orders/:id/after-sales` |
| Refund request | Blocked | admin-only refund route; policy text explains staff review |
| Return/refund policy + support instructions | Done | form footer + support links |
| No fake functionality | Done | every gap surfaced in UI text and reports |

## L. UI/UX

| Requirement | Status | Where |
| --- | --- | --- |
| Mobile-first responsive | Done | `app.css` breakpoints; **not visually verified on a device** |
| Skeletons / empty / error with retry | Done | `States.tsx` used across catalog/product/cart |
| Success/error notifications | Done | `ToastProvider` |
| Confirm dialogs for destructive actions | Done | cart removal, order cancel |
| Accessible labels / keyboard | Done | labels, `aria-live`, `aria-pressed`, Escape handling, focus-visible |
| Image ratios, stock labels, price/discount presentation | Done | CSS aspect ratios + badges |
| Sticky mobile cart/checkout actions | Done | `.cart-summary`, `.order-actions` at ≤700 px |

## Counts

Done 66 · Done (device) 6 · Partial 9 · Blocked 7 · Decision 3
(decisions: "help me choose" enum, township data ownership, promotion source — see `CLIENT_DECISIONS_REQUIRED.md`).
