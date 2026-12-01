# Backend Changes Required

The frontend work is complete for every feature the current API supports. The items below are the
remaining backend work, ordered by customer impact. Every contract is written against the existing
code in `maxx-medusa-backend/apps/backend` (module `maxx`, `toPublicOrder`, status enums) — nothing
here is a guess about the current schema.

## 1. Order history — `GET /store/maxx/orders` (highest priority)

- Auth: customer Bearer (`authenticate("customer", ["session","bearer"])`, same as `/store/maxx/checkout`).
- Query: `limit` (default 20, max 100), `offset`, optional `status`.
- Behaviour: filter `listMaxxOrders({ customer_id: auth.actor_id })`, newest first, map with the
  existing `toPublicOrder()` so the payload matches the checkout response exactly.
- Response: `200 { orders: PublicOrder[], count, offset, limit }`.
- Why: My Orders, tracking refresh, reorder and after-sales all need the server list the frontend
  currently has to substitute with a device-local copy.

## 2. Single order read — `GET /store/maxx/orders/:id`

- Auth: customer Bearer; look up by `id` **or** `display_id` and require `customer_id === actor_id`.
- Response: `200 { order: PublicOrder }`; `404 { code: "ORDER_NOT_FOUND" }`.
- Optional public tracking alternative: `POST /store/maxx/orders/track`
  `{ display_id, phone_number }` → redacted order (no `phone_number`, no street details),
  for customers who lost their session. Rate-limit it and log attempts.

## 3. Motorcycle models — `GET /store/maxx/motorcycle-models`

- Query: `brand_id`, `is_active` (default true).
- Response: `{ models: [{ id, brand_id, name, name_my, name_en, model_year, trim, variant }] }`.
- Why: the finder can only offer brand → compatible products today. The admin route
  `/admin/maxx/motorcycle-models` already queries these rows; only a public read route is missing.

## 4. Compatibility by product — extend `GET /store/maxx/compatibility`

- Accept `product_id` (and optionally `variant_id`) in addition to `model_id` / `brand_id`, and
  include the joined product (`{ id, title, handle, thumbnail }`) in each row.
- Why: product pages need "fits these motorcycles"; today only the reverse direction exists, and the
  storefront must batch `/store/products?id[]=…` to render finder results.

## 5. Voucher validation — `POST /store/maxx/vouchers/validate`

- Body: `{ code, cart_id }` (customer token optional).
- Reuse `listVouchers`, `assertVoucherUsageLimits`, `assertVoucherEligibility`, `voucherDiscount`
  from the checkout workflow so preview and order cannot disagree.
- Response: `200 { valid: true, code, discount_mmk, minimum_order_mmk }` or
  `400 { code: "VOUCHER_NOT_FOUND" | "VOUCHER_EXPIRED" | "VOUCHER_MINIMUM_NOT_MET" | "MAXX_VOUCHER_NOT_ELIGIBLE" | "VOUCHER_USAGE_LIMIT_REACHED" }`.
- Why: the client requires a visible discount before ordering; the frontend currently refuses to show
  an unverified amount.

## 6. Quantity price tiers — `GET /store/maxx/pricing/tiers?variant_id=`

- Response: `{ variant_id, tiers: [{ min_qty, max_qty, tier_price_mmk, is_active }] }`.
- Why: `/store/maxx/pricing` answers for one quantity only, so the product page cannot render the
  full tier table the client asked for.

## 7. Myanmar locations — `GET /store/maxx/locations/regions` + `townships?region=`

- Response: `{ regions: [{ code, name, name_my }] }` and `{ townships: [{ code, name, name_my }] }`.
- Why: the checkout currently uses a client-side reference list for Region/State and free text for
  Township; staff need consistent values to route deliveries.

## 8. Wishlist — `GET/POST/DELETE /store/maxx/wishlist`

- Auth: customer Bearer. Body `{ product_id, variant_id? }`.
- Response: `{ items: [{ product_id, variant_id, created_at }] }`.
- Why: the client asked for wishlist continuity across devices; today it is device-local only.

## 9. Customer profile — `POST /store/customers/me`

- Body: `{ first_name?, metadata?: { saved_motorcycle?: { brand_id, model_id?, name } } }`.
- Why: the profile card can show name/phone but cannot save them or store the customer's motorcycle.

## 10. Refund request — `POST /store/orders/:id/refunds`

- Body: `{ reason, amount_mmk?, items? }`; response `201 { refund_request }`.
- Why: after-sales supports returns but not refund requests from the storefront (refunds are
  admin-only today).

## 11. Configuration / operations

- `VIBER_HANDOFF_ENABLED=true` **and** `VIBER_BUSINESS_LINK` must be set, otherwise
  `GET /store/orders/:id/viber-handoff` returns `viber_enabled: false` and the storefront falls back
  to the support phone. `VIBER_SUPPORT_PHONE` must be `+959974880709` so the confirmation page and
  handoff text match the storefront hotline. `VIBER_SUPPORT_HOURS`, `VIBER_SUPPORT_TIMEZONE`,
  `VIBER_SUPPORT_DAYS` drive the fallback text.
- `MAXX_APPLY_TIER_PRICING=true` is required for the tier price shown on the product page to be the
  price actually charged at order creation.
- CORS must allow the storefront origin for `GET/POST/DELETE` and the `x-idempotency-key`,
  `x-publishable-api-key`, `authorization` headers.
- OTP delivery depends on `OTP_PROVIDER` (`mock` writes the code to the backend log, `twilio` sends
  SMS) and `SMS_OTP_*` settings; verify one live login before launch.

## 12. Already satisfied (no change needed)

Cart create/update/delete line items, regions, categories, product list/detail, OTP send/verify with
guest-cart merge, MaxX checkout with idempotency, order cancel, after-sales cases, Viber handoff.
