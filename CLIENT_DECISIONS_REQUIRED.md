# Client Decisions Required

These are the points where the current backend cannot express what was asked, or where the business
rule is ambiguous. Nothing here is guessed in code; the storefront takes the safest option and states
it in the UI.

## 1. "Help me choose" delivery preference

- Client requirement: three options — bus gate / direct delivery / help me choose.
- Backend enum (`MAXX_DELIVERY_PREFERENCES`): `direct_delivery` | `bus_gate` only.
- Current frontend behaviour: the "help me choose" option is selectable; the order is submitted as
  `direct_delivery` **and** a note "ပို့ဆောင်မှုနည်းလမ်းကို Viber မှ ဆိုင်နှင့် တိုင်ပင်ရန်" is attached so
  staff confirm the method on Viber.
- Decision needed: add a third backend value (`consult` / `to_be_confirmed`) and update
  `normalizeCheckoutProfile`, the staff confirmation route and any dispatch logic — or keep the
  note-based workaround (recommended short-term because it needs no migration).

## 2. Township data ownership

- The backend stores `region` and `township` as free text (≤120 chars) and has no list endpoint.
- Current frontend behaviour: Region/State dropdown of Myanmar's 7 states + 7 regions + Nay Pyi Taw
  (`src/data/myanmar.ts`, values in English to match staff-facing records); Township is free text.
- Decision needed: confirm the region list, the spelling to store (English vs Burmese), and whether
  the business wants a managed township list (then the backend needs GAP-7 endpoints).

## 3. Voucher discount visibility

- The backend only evaluates vouchers at order creation, so the cart cannot show a verified discount.
- Current frontend behaviour: the code is stored and shown as "verified when the order is placed";
  the real discount appears on the confirmation page from the order response.
- Decision needed: approve a `POST /store/maxx/vouchers/validate` endpoint (recommended) or accept
  "discount confirmed after ordering".

## 4. Promotions on the homepage

- The requirement lists "promotions" but there is no promotion/banner API in the backend.
- Current frontend behaviour: a static Burmese/English promo strip ("free delivery over 150,000 Ks")
  that matches the existing homepage copy.
- Decision needed: provide the promotion copy/period, or approve a small promotions endpoint
  (`GET /store/maxx/promotions` → title, body, image, link, valid dates).

## 5. Quantity tier pricing display

- `/store/maxx/pricing` returns one applicable tier; the full table needs a new endpoint.
- Current frontend behaviour: shows the applicable unit price and its `min_qty` for the chosen
  quantity, labelled as confirmed at order time. Cart totals stay the Medusa cart totals.
- Decision needed: approve GAP-6, and confirm whether cart totals should display tier prices before
  the order is created (that needs tier-aware cart pricing on the backend).

## 6. Order history ownership

- There is no server order list. The storefront keeps the last 25 orders **on the device** without
  the phone number and labels them clearly.
- Decision needed: confirm that a server-side account history is required for launch (recommended:
  yes — customers change phones and clear browsers). Until then, customers who lose the device must
  quote their Order ID to support.

## 7. Product name language

- Product titles come from Medusa; there is no Burmese title field. Category names have a Burmese
  mapping for the seeded categories only.
- Current frontend behaviour: product titles stay as entered in Medusa.
- Decision needed: either add `metadata.name_my` to products (frontend can render it when present)
  or accept English product names inside Burmese UI.

## 8. Compatibility display on the product page

- The compatibility API only filters by brand/model, not by product.
- Current frontend behaviour: the product page shows "compatibility not guaranteed — confirm with
  the shop" instead of a motorcycle list.
- Decision needed: approve GAP-4, and confirm the wording/liability policy for
  "guaranteed" vs "not guaranteed" fitment.

## 9. Refunds and returns

- After-sales supports wrong/damaged/missing/undelivered/return cases; refunds are admin-only.
- Current frontend behaviour: the form offers those five cases and states that refunds are decided
  by staff after review.
- Decision needed: confirm the return window (currently stated as 3 days from delivery) and whether
  customers may open refund requests in the storefront.

## 10. Free-delivery threshold

- The homepage copy says free delivery from 150,000 Ks, but the MaxX order stores
  `delivery_fee_mmk = 0` with "confirmed on Viber" and there is no fee rule in the API.
- Decision needed: confirm the threshold, who applies it, and whether it should appear as a computed
  line on the order or remain a Viber conversation.

## 11. Payment methods

- The order workflow records `payment_status = unpaid` and expects staff to send instructions /
  verify a transfer; the Medusa payment-provider path is not used by the MaxX checkout.
- Decision needed: confirm that cash-on-delivery / bank transfer with Viber verification is the
  launch scope (no online card payment), so the UI never promises a payment method that does not exist.
