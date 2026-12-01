# API Integration Gap Report

Backend inspected (read-only): `..\maxx-medusa-backend\apps\backend`
Frontend API layer: `src/lib/maxx-api.ts`
Verification method: route files + `src/api/middlewares.ts` + workflows were read; no endpoint in this report is guessed.

## 1. Backend endpoints confirmed to exist

| Method | Path | Auth | Contract (verified) |
| --- | --- | --- | --- |
| POST | `/store/maxx/auth/otp/send` | public | `{phone, purpose?, device_id?}` → `201 {challenge{id,phone_number,purpose,attempts,max_attempts,expires_at}, expires_in_seconds:600, resend_after_seconds:60}`; errors `{code,message}` |
| POST | `/store/maxx/auth/otp/verify` | public | `{challenge_id, phone, code, purpose?, email?, cart_id?}` → `{verified, challenge{challenge_id,phone_number,purpose,verified_at}, customer_id, token, token_type, cart_transferred}`; the guest cart is merged **only** when `cart_id` is sent |
| GET | `/store/maxx/brands` | public | `{brands: [{id,name,name_my,name_en,slug,is_active,sort_order}]}` |
| GET | `/store/maxx/compatibility?model_id=&brand_id=` | public | `{compatibilities: [{id,product_id,variant_id,brand_id,model_id,year_from,year_to,variant,is_guaranteed}]}`; 400 `MODEL_OR_BRAND_REQUIRED` when both are missing |
| GET | `/store/maxx/pricing?variant_id=&quantity=` | public | `{variant_id,quantity,currency_code:"mmk",tier_applied,unit_price_mmk|null,tier|null}` — the **single matching tier**, not a list |
| POST | `/store/maxx/checkout` | **customer Bearer** | `{cart_id, customer_name, phone_number, region, township, delivery_preference:"direct_delivery"\|"bus_gate", voucher_code?, note?, idempotency_key?}` + header `x-idempotency-key` → `201/200 {order, replayed}`; `order` is `toPublicOrder()`; error bodies are `{code}` only, e.g. `CUSTOMER_AUTH_REQUIRED`, `PHONE_VERIFICATION_REQUIRED`, `MAXX_INVALID_IDEMPOTENCY_KEY`, `MAXX_REGION_REQUIRED`, `MAXX_TOWNSHIP_REQUIRED`, `MAXX_INVALID_DELIVERY_PREFERENCE`, `VOUCHER_NOT_FOUND`, `VOUCHER_USAGE_LIMIT_REACHED`, `MAXX_CART_ALREADY_COMPLETED`, `MAXX_CART_OWNERSHIP_MISMATCH` |
| POST | `/store/orders/:order_id/cancel` | **customer Bearer** | internal order id → `{order}`; 409 `ORDER_CANNOT_BE_CANCELLED` when status/payment not cancellable |
| POST | `/store/orders/:order_id/after-sales` | **customer Bearer** | `{case_type: wrong_item\|damaged_item\|missing_item\|undelivered\|return_request, item_references?, notes?, photo_urls?}` → `201 {after_sales_case}` |
| GET | `/store/orders/:order_id/viber-handoff` | public | accepts internal id **or** `display_id` → `{order_id(display), copyable_text, viber_enabled, viber_deep_link, support_phone, support_hours, support_timezone, is_open, fallback_message}` |

Medusa core endpoints used (unchanged): `/store/regions`, `/store/products`, `/store/product-categories`, `/store/carts`, `/store/carts/:id/line-items`, `/store/carts/:id/line-items/:item_id`, `/store/customers/me`.

## 2. Blocking gaps (reported, never faked)

### GAP-1 — No store endpoint to list a customer's orders *(My Orders, history, reorder)*
- Expected: `GET /store/maxx/orders?limit=&offset=` with customer Bearer, filtered by `auth_context.actor_id`, newest first.
- Response: `{orders: PublicOrder[], count, offset, limit}` where `PublicOrder` is the existing `toPublicOrder()` shape.
- Purpose: order history list. The model and `listMaxxOrders({ customer_id })` already exist in `MaxxModuleService`; only the route is missing.
- Interim frontend behaviour: the checkout response is stored **on the device** (no phone number, no token) and listed as "ဤစက်ပစ္စည်းတွင်တင်ခဲ့သောအော်ဒါများ". Clearly labelled, never presented as a server-synced history.

### GAP-2 — No store endpoint to read a single order / public tracking *(order detail, timeline, receipt image)*
- Expected: `GET /store/maxx/orders/:id` (customer Bearer) **or** `POST /store/maxx/orders/track` with `{display_id, phone_number}` returning a redacted public order (no phone, no street address).
- The fields already exist on the model: `order_status`, `payment_status`, `delivery_status`, `dispatch_details`, `delivery_tracking`, `payment_evidence`, `payment_instructions`, `confirmed_at`, `cancelled_reason`.
- Interim frontend behaviour: the timeline renders from the payload returned at checkout with an explicit "last updated" timestamp; no auto-refresh is claimed.

### GAP-3 — No store endpoint for motorcycle models *(finder: brand → model → year → variant)*
- Expected: `GET /store/maxx/motorcycle-models?brand_id=&is_active=true` → `{models:[{id,brand_id,name,name_my,name_en,model_year,trim,variant}]}` (mirror of `models/motorcycle-model.ts`).
- Brands are public (`/store/maxx/brands`), models are admin-only (`/admin/maxx/motorcycle-models`), so only a public read route is missing.
- Interim frontend behaviour: brand → compatible products via `/store/maxx/compatibility?brand_id=…`; the model/year/variant steps are rendered as unavailable with an explanation. No hardcoded motorcycle list is added.

### GAP-4 — Compatibility rows are not joined to product data
- `GET /store/maxx/compatibility` returns `product_id`s only, so the storefront follows up with `/store/products?id[]=…` (batched, limited `fields`).
- Preferred: include `product:{id,title,handle,thumbnail}` or accept `expand`.
- `is_guaranteed` stays visible: when `false` the UI shows "အာမခံမှုမရှိ" instead of claiming guaranteed fitment.

### GAP-5 — No voucher validation/preview endpoint
- `voucher_code` is only evaluated inside order creation (`listVouchers`, `assertVoucherUsageLimits`, `assertVoucherEligibility`, `voucherDiscount`).
- Expected: `POST /store/maxx/vouchers/validate` `{code, cart_id}` → `{valid, code, discount_mmk, minimum_order_mmk, message_code}`; invalid answers `400 {code:"VOUCHER_INVALID"|"VOUCHER_EXPIRED"|"VOUCHER_MINIMUM_NOT_MET"}`.
- Interim frontend behaviour: the code is kept in the cart, the UI states "အော်ဒါတင်ချိန်တွင် အတည်ပြုမည်", and **no discount amount** is displayed until the order response returns the verified `discount_mmk`.

### GAP-6 — No quantity price-tier listing endpoint
- `/store/maxx/pricing` answers for exactly one quantity.
- Expected: `GET /store/maxx/pricing/tiers?variant_id=` → `{tiers:[{min_qty,max_qty,tier_price_mmk}]}`.
- Interim frontend behaviour: one debounced request per quantity change returns the **applicable** unit price plus the tier's `min_qty`; no invented tier table.

### GAP-7 — No Myanmar region/township reference data
- Checkout validates only non-empty strings ≤120 chars.
- Expected: `GET /store/maxx/locations/regions` → `{regions:[{code,name,name_my}]}` and `GET /store/maxx/locations/townships?region=…`.
- Interim frontend behaviour: Region/State is a fixed dropdown of Myanmar's 7 states + 7 regions + Nay Pyi Taw (`src/data/myanmar.ts`, client-supplied reference data); Township is a searchable free-text input. No township dataset is invented. Values are sent verbatim.

### GAP-8 — No wishlist API/model
- Expected: `GET/POST/DELETE /store/maxx/wishlist` (customer auth) with `{product_id, variant_id}`.
- Interim frontend behaviour: device-local wishlist (product ids only), kept across refreshes and reused after OTP sign-in without claiming account sync.

### GAP-9 — No customer profile update endpoint
- OTP verify creates the customer; only `GET /store/customers/me` is used. Customer name and saved motorcycle stay on the device.
- Expected: `POST /store/customers/me {first_name}` plus optional `metadata.saved_motorcycle`.

### GAP-10 — Refund requests have no store endpoint
- After-sales accepts 5 case types but not `refund_request`; refunds are admin-only (`/admin/maxx/orders/:id/resolve-refund`).
- Interim frontend behaviour: the form offers only the supported case types and explains that refunds are decided by staff after review.

## 3. Contract details that already affected the old code

1. `POST /store/maxx/checkout` authenticates in middleware before reading the body, so a missing/expired token yields Medusa's own 401 — the frontend treats `401` as "re-verify phone".
2. `PHONE_VERIFICATION_REQUIRED` (409) means the token has no `phone_number` metadata; OTP verification must happen in the same session before checkout.
3. `idempotency_key` must be 8–128 chars matching `^[A-Za-z0-9:_-]+$`; the frontend generates `maxx-<cartid>-<time>-<rand>` once per checkout attempt and reuses it until the order succeeds.
4. The MaxX checkout does not use Medusa shipping methods or payment sessions, so the delivery fee remains "to be confirmed" (0) until staff confirm it.
5. `delivery_preference` accepts only `direct_delivery | bus_gate`; the client's "help me choose" has no backend value (see `CLIENT_DECISIONS_REQUIRED.md`).
6. Backend error bodies for the MaxX routes carry `code` only (no `message`), so the frontend must map codes to Burmese text.
7. `GET /store/orders/:order_id/viber-handoff` is public and accepts `display_id`, so the confirmation page can load it with the human-readable id.
8. `GET /store/maxx/compatibility` filters by `model_id` or `brand_id` **only** — there is no `product_id` filter, so a product page cannot list "motorcycles this part fits". The product page therefore shows the honest "confirm with the shop" note instead of an empty or invented list.

## 4. Implementation status after this work

| Gap | Frontend status now | What is needed to finish |
| --- | --- | --- |
| GAP-1 order list | Device-local list of orders created by `POST /store/maxx/checkout`, labelled as device-only | `GET /store/maxx/orders` |
| GAP-2 single order read | Detail/timeline rendered from the stored checkout payload with a "last updated" stamp | `GET /store/maxx/orders/:id` (or tracking by id + phone) |
| GAP-3 motorcycle models | Brand step works from `/store/maxx/brands`; model/year/variant steps show the API-missing note | `GET /store/maxx/motorcycle-models` |
| GAP-4 compatibility join | Compatible product ids are resolved with `/store/products?id[]=…`; `is_guaranteed=false` is shown as "not guaranteed" | include product data in the compatibility response |
| GAP-5 voucher preview | Code is stored and sent to checkout; discount only appears from the verified order response | `POST /store/maxx/vouchers/validate` |
| GAP-6 tier listing | Applicable tier (single quantity) is fetched from `/store/maxx/pricing` and labelled as confirmed at order time | `GET /store/maxx/pricing/tiers` |
| GAP-7 locations | Region/State dropdown from `src/data/myanmar.ts`; Township free text | region/township endpoints |
| GAP-8 wishlist sync | Device-local wishlist with a visible account-sync note | wishlist endpoints |
| GAP-9 profile update | Verified phone/name shown from `/store/customers/me`; nothing is written back | `POST /store/customers/me` |
| GAP-10 refunds | After-sales form offers the 5 supported case types and states refunds are staff-decided | a store refund route |


