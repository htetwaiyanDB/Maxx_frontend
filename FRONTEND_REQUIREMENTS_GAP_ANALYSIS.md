# MaxX Moto Frontend — Requirements Gap Analysis

Legend: **C** = Completed, **P** = Partially completed, **M** = Missing, **B** = Blocked by backend API, **D** = Requires client decision.
Locations refer to the pre-change code.

## A. Burmese-first experience

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| A1 | Burmese is default language | C | `App.tsx:63` initial `'my'`; `index.html:2` `lang="my"` |
| A2 | English available via toggle | C | `App.tsx:635` `.language-toggle` |
| A3 | All customer-facing text translated | P | Homepage/hero/brands/cart strings translated (`i18n.ts`), but catalog heading, product card alt text, sort labels, catalog count, loading/error text are hardcoded (`App.tsx:715-727`); product names never resolve (`i18n.ts:27`) |
| A4 | Buttons, validation errors, order statuses, OTP instructions translated | P | Checkout + OTP error codes translated (`App.tsx:65-170`); order statuses have **no** translation table at all; contact/support strings hardcoded |
| A5 | Persist language across refresh | M | No storage write; `useState` only |
| A6 | No hardcoded customer-facing strings in components | M | ~120 literal strings in JSX |
| A7 | Burmese fonts render correctly | C | `locale.css:1-2` + Google font link |
| A8 | Tested on mobile sizes | P | Media queries at 1100/700/380 px exist, never verified on device |

## B. Homepage

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| B1 | Search bar | C | `App.tsx:656-661` (submits to `/products?q=`) |
| B2 | Motorcycle finder shortcut | M | Only brand tiles (`App.tsx:708-711`), no finder |
| B3 | Product categories | C | `App.tsx:646-654`, `676-684` |
| B4 | Promotions | M | Hero slides are static copy (`App.tsx:50-54`); no promotion data source used |
| B5 | Popular / featured products | P | Best sellers by `metadata.best_seller`/tag; no fallback distinction between popular and featured |
| B6 | Cart icon with item count | C | `App.tsx:665-667` |
| B7 | My Orders / Account access | M | Account button only shows a toast (`App.tsx:664`) |
| B8 | Customer support / Viber contact | P | Hotline numbers exist; no Viber link/handoff |
| B9 | Guest browsing without login | C | No auth gate on browse |

## C. Search, filter, sort

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| C1 | Search by name | C | `App.tsx:312` |
| C2 | Search by keyword | P | Only title/category/brand concatenation, no description/SKU |
| C3 | Search by SKU | M | `variants.sku` not requested or stored |
| C4 | Search by brand | P | Uses `metadata.brand` client-side only |
| C5 | Search by motorcycle model | M | No model data in the UI |
| C6 | Category / subcategory filters | P | Single flat category, no subcategory (Medusa `parent_category_id` unused) |
| C7 | Compatibility filter | M | `getProductCompatibility` exists, unused |
| C8 | Price range filter | M | None |
| C9 | In-stock filter | M | `soldOut` flag only disables add-to-cart |
| C10 | Discounted filter | M | No `calculated_price` comparison / price list awareness |
| C11 | Sort: recommended / newest / popularity / price | M | No sort UI; strings unused |
| C12 | Backend filtering and pagination | M | Client-only, fixed `limit=100`, no `offset` |
| C13 | Filter state synced with UI/URL | P | `q`/`category` read from URL once; changes use `replaceState` but no popstate handling |
| C14 | Clear filters + empty state | C | `App.tsx:743` |
| C15 | Avoid unnecessary requests / debounce | M | Single request, but every keystroke reruns full `products.filter` |

## D. Motorcycle finder

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| D1 | Brand → model → year → variant selection | M | No UI. Brand list available (`GET /store/maxx/brands`) |
| D2 | Retrieve brands/models from backend | P | Brands only; **no store endpoint for models** → B |
| D3 | Show compatible products | P | API exists (`/store/maxx/compatibility?brand_id=` / `?model_id=`), never called; response is raw compatibility rows without product data → needs product join |
| D4 | Never claim guaranteed compatibility | M | Not applicable yet; `is_guaranteed` flag must be surfaced |
| D5 | Browse without selecting a motorcycle | C | Browsing is unrestricted |
| D6 | Saved motorcycle info | B | No customer-attribute storage API exposed by the OTP flow |

## E. Product detail page

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| E1 | Dedicated product page/route | M | Only grid cards |
| E2 | Name, SKU, brand | P | Name/brand in card; SKU never fetched |
| E3 | Up to 4 images with loading/fallback | P | All images loaded, no skeleton/fallback (`App.tsx:732`) |
| E4 | Description | M | `description` not requested in the product query |
| E5 | Options / variants | M | Only `variants[0]` used (`App.tsx:238`); other variants unreachable |
| E6 | Price / promotional price | P | `calculated_price` only; no `original_price` display |
| E7 | Stock availability | P | `inventory_quantity === 0` only, no low-stock text |
| E8 | Quantity selector + tier pricing display | M | Tiers API unused |
| E9 | Compatible motorcycle info | M | Compatibility API unused |
| E10 | Add to cart / wishlist / support contact | P | Add to cart only; wishlist missing |
| E11 | Revalidate stock and price before checkout | M | No revalidation |

## F. Cart and pricing

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| F1 | Add/remove/increase/decrease | C | `App.tsx:338-355` |
| F2 | Show image, name, SKU, variant/options, unit price, qty, line total | P | Image/name/unit price/qty only; no SKU, no variant, no line total (`App.tsx:761-766`) |
| F3 | Stock availability per line | M | Not shown |
| F4 | Recalculate quantity pricing | M | `cartSubtotal` uses base price only |
| F5 | Subtotal / discounts / voucher / delivery fee status | P | Subtotal + "delivery confirmed later" note only (`App.tsx:767`) |
| F6 | Guest cart survives refresh/navigation/restart | M | In-memory only |
| F7 | Use Medusa cart/session mechanism | P | Cart built at checkout, then discarded on any change |
| F8 | No sensitive data in localStorage | C | Only the JWT (existing convention) |
| F9 | Guest cart merged after OTP, quantities/options preserved, duplicate prevention | M | `verifyPhoneOtpCode({cartId})` not passed (`App.tsx:413`); backend merge workflow exists |
| F10 | Merge errors must not delete cart | M | Not handled |
| F11 | Voucher apply/remove/validate/reset totals, never show unverified discount | M | No voucher UI. Checkout accepts `voucher_code`; **no preview endpoint** → B |

## G. Authentication (phone OTP)

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| G1 | Guest browse without auth | C | — |
| G2 | Phone-only identification | C | `App.tsx:772-784` |
| G3 | Send/verify OTP via backend | C | `requestPhoneOtpCode` / `verifyPhoneOtpCode` |
| G4 | Auto create/authenticate account | C | Backend `issuePhoneCustomerSessionWorkflow` |
| G5 | Resend OTP | C | `App.tsx:805-808` with cooldown |
| G6 | Change phone number | P | Only by resetting the whole OTP state (`resetOtp`) — no explicit action |
| G7 | Show OTP expiry/retry info | P | Only `resend_after_seconds`; `expires_in_seconds` (600 s) is returned but ignored |
| G8 | Prevent repeated submission | C | `isAuthenticating` disables the button |
| G9 | Handle invalid OTP / network errors | C | `otpErrorText` + fallback message |
| G10 | Preserve cart through OTP | P | Cart is in memory so it survives, but no merge/persistence |
| G11 | No secrets in logs/UI | C | Code never echoed; mock OTP only in backend log |
| G12 | Auth required only at order time | C | `startCheckout` gates on token |

## H. Checkout

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| H1 | Name/shop name, verified phone | P | Name + phone collected, but **email is required** (`App.tsx:457-464`) and phone is not pinned to the verified number |
| H2 | Region / State | M | Only free-text `city` (`App.tsx:891-901`), no region list |
| H3 | Township | M | Not collected; address is one free-text line |
| H4 | Delivery preference (bus gate / direct / help me choose) | M | UI collects Medusa shipping options instead |
| H5 | No house/street/ward/bus-gate/branch fields | M | Current UI requires `address_1` (house + street) and `city`, plus optional postal code |
| H6 | No email or password required | M | Email is validated as required |
| H7 | Review of items, qty, price, discounts, voucher, subtotal, delivery fee status | P | Payment step shows totals only; no item list in review, no voucher |
| H8 | Confirmation statement + submit | P | Payment step, Medusa `completeCart` |
| H9 | Searchable region/township dropdowns from backend | B | No backend location API (backend stores free text, max 120 chars) → D |
| H10 | Revalidate stock/price/voucher before submit, prevent duplicate orders, idempotency | M | No idempotency key, no revalidation |

## I. Order creation and Viber

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| I1 | Save order through MaxX workflow before Viber | M | `POST /store/maxx/checkout` never called |
| I2 | Retrieve unique Order ID | P | `completeCart` order only; MaxX `display_id` (`MAXX-261129-7KQ4M2`) never obtained |
| I3 | Confirmation page with summary + next steps | P | Only "order number" + total (`App.tsx:959-969`) |
| I4 | Copy Order ID | M | — |
| I5 | Continue to Viber using `getViberHandoff()` | M | API exists, unused |
| I6 | Fallback support contact | P | Hotline only; backend `fallback_message` unused |
| I7 | Never open Viber before save, keep page on failure, no duplicate orders | M | — |
| I8 | Tell customer delivery details/charges need confirmation | P | `deliveryNote` string only |

## J. Wishlist, orders, reorder, profile

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| J1 | Wishlist add/remove/page/empty state/add to cart | M | No wishlist at all |
| J2 | Guest wishlist retained on device | M | No storage |
| J3 | Wishlist tied to account | B | No wishlist API/model in backend |
| J4 | Order history + detail | B | **No `GET /store/maxx/orders` or `GET /store/maxx/orders/:id`**; `toPublicOrder` exists but is only returned by checkout |
| J5 | Reorder with current price/stock checks | P | Only possible from locally stored checkout responses (no history API) |
| J6 | Profile (name, verified phone, saved orders, saved motorcycle) | B | No store endpoint for customer profile update / order listing |

## K. Tracking and after-sales

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| K1 | Order progress timeline, payment/delivery status separate | P | Statuses exist on the order model; no UI |
| K2 | Dispatch info, carrier receipt/reference | B | `dispatch_details`/`delivery_tracking` written only by admin routes; no public GET |
| K3 | Support contact | P | Hotline text only |
| K4 | Tracking privacy (auth or order id + phone verification) | B | No tracking endpoint to protect |
| K5 | After-sales: wrong/damaged/missing, return, refund, policies | P | `POST /store/orders/:id/after-sales` exists (customer auth, internal order id) but **no UI**; refunds are staff-side only |
| K6 | No fake functionality where API missing | C | Nothing was faked; gaps are documented |

## L. UI/UX quality

| # | Requirement | Status | Evidence / gap |
| --- | --- | --- | --- |
| L1 | Mobile-first responsive layout | P | Breakpoints exist (1100/700/380) but several new flows are unpaved for mobile |
| L2 | Skeletons, empty, error states | M | Text-only loading/error |
| L3 | Success notifications | C | `toast` (`App.tsx:973`) |
| L4 | Confirmation dialogs for destructive actions | M | — |
| L5 | Accessible labels + keyboard support | P | Labels/aria mostly present; no focus trap, no `aria-live` on errors |
| L6 | Image aspect ratios, stock labels, price/discount presentation | P | Fixed aspect boxes in CSS; no discount badge |
| L7 | Sticky mobile cart/checkout actions | M | — |

## Summary count (pre-change)

Completed 22 · Partially completed 26 · Missing 30 · Blocked by backend 9 · Requires client decision 2.
