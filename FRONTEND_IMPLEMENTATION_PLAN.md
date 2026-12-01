# Frontend Implementation Plan

Derived from `FRONTEND_AUDIT_REPORT.md`, `FRONTEND_REQUIREMENTS_GAP_ANALYSIS.md` and `API_INTEGRATION_GAP_REPORT.md`.
Constraint: preserve the existing design system (`styles.css`, `checkout.css`, `locale.css`), keep every working feature, add no new runtime dependency.

## Target structure (gradual refactor, no rewrite of the design)

```
src/
  components/
    common/    EmptyState, ErrorState, Skeleton, Toast, ConfirmDialog, QuantityStepper
    layout/    UtilityBar, SiteHeader, SiteFooter, MobileHelp
    product/   ProductCard, ProductGrid, ProductImageGallery
    cart/      CartDrawer, CartLine, CartSummary, VoucherForm
    checkout/  CheckoutFlow, OtpStep, DetailsStep, ReviewStep, OrderConfirmation
    orders/    OrderList, OrderCard, OrderTimeline, AfterSalesForm
  pages/       HomePage, CatalogPage, ProductPage, OrdersPage, WishlistPage
  features/    motorcycle-finder/MotorcycleFinder, catalog/filters.ts (pure helpers)
  contexts/    LanguageContext, CartContext, AuthContext, WishlistContext, ToastContext
  hooks/       useCatalog, useDebouncedValue, useRoute
  lib/         maxx-api (extended), router, storage, errors, format
  types/       maxx.ts (public order, statuses, cart line, product view model)
  data/        myanmar.ts (region reference data), products.ts (unchanged helpers)
```

`App.tsx` becomes a thin shell: providers + router + layout + page switch (< 150 lines).

## Stage order

### Stage A — Foundation (safe, no behaviour loss)
1. `types/maxx.ts`: `MaxxPublicOrder`, `MaxxOrderItemSnapshot`, status unions copied from `lib/maxx-status.ts`, cart line view model, `DeliveryPreference`.
2. `lib/maxx-api.ts`: export the fetch helpers, add `getProducts`, `getProduct`, `getProductCategories`, `getCart`, `updateCartLineItem`, `deleteCartLineItem`, `createMaxxOrder`, `submitAfterSalesCase`, `cancelMaxxOrder`; keep every existing function untouched.
3. `lib/storage.ts` (safe JSON), `lib/errors.ts` (code → Burmese message), `lib/format.ts` (MMK), `lib/router.ts` (pathname router: `/`, `/products`, `/product/:id`, `/finder`, `/orders`, `/wishlist`).
4. `i18n.ts` rewritten as a flat typed dictionary (Burmese first, English mirrored) including error/status/checkout keys; existing keys preserved.
5. Providers: language (persisted), toast, wishlist (device-local), auth (token + customer), cart (Medusa-backed).

### Stage B — Catalog
6. `useCatalog`: one paginated fetch (`limit=100`, `offset` loop) with region prices and `fields` covering `variants.sku`, `inventory_quantity`, `options`, `description`, `images`, `categories`; module-level promise cache shared by home/catalog/detail.
7. Catalog page: debounced search (300 ms) using backend `q` + `category_id` + `order`, plus client-side SKU/brand/model/price/stock/discount refinement; sort control (recommended/newest/price asc/desc/popularity); URL sync; clear filters; empty/error/skeleton states.
8. Product page: gallery (max 4 images, lazy, fallback), SKU/brand/description, variant selector, stock label, quantity stepper, tier price from `/store/maxx/pricing` (debounced, labelled as the applicable tier), compatibility list via `/store/maxx/compatibility` joined with products, add to cart, wishlist button, support card.
9. Motorcycle finder: brands from `/store/maxx/brands`, compatible products by brand; model/year/variant steps reported as unavailable (GAP-3) with an explicit note.

### Stage C — Cart, pricing, vouchers, wishlist
10. Cart provider: create the Medusa cart on first add (`region_id` from `/store/regions`), persist `cart_id` in `localStorage`, refresh on mount (completed/missing cart → recreate), optimistic quantity updates with rollback.
11. Cart drawer: image/title/SKU/variant/unit price/qty/line total, stock warnings, Medusa subtotal/discount, delivery fee "to be confirmed", voucher form (stores the code, no unverified amount), checkout CTA, sticky mobile footer.
12. Wishlist provider + page: add/remove, empty state, add-to-cart from wishlist.

### Stage D — OTP and cart merge
13. `AuthContext`: send/verify with the cart id so `cart_transferred` works, expiry countdown from `expires_in_seconds`, resend gate, change-number action, message map for every documented OTP error.
14. On success: store the token, refresh `/store/customers/me`, prefill the checkout profile, keep the same cart id (backend transfers ownership).

### Stage E — Checkout, order, Viber
15. `CheckoutFlow` steps `otp → details → review → done`. Details = name/shop, verified phone (read-only), Region (dropdown), Township (searchable input), delivery preference (`bus_gate` / `direct_delivery`, "help me choose" stored as a note).
16. Review: cart lines, totals, voucher status, delivery fee status, confirmation statement; submit calls `createMaxxOrder` with a stable idempotency key and blocks repeat submits.
17. Confirmation: `display_id`, copy action, item summary, statuses, next steps, `getViberHandoff(display_id)` Viber CTA, fallback message/support phone, delivery-charge notice.
18. Save the returned order into the device order store (no phone number) for My Orders / reorder / after-sales.

### Stage F — Orders, tracking, after-sales
19. `OrdersPage`: device orders (clearly labelled + server-history gap note), detail with separate order/payment/delivery statuses, timeline, totals, items, "last updated", reorder (current prices + stock check), cancel (backend route), after-sales form (5 supported case types), support contact.

### Stage G — Quality
20. Skeletons, empty/error states with retry, toasts, confirm dialog for removals, focus-visible + `aria-live`, focus trap in the drawer, sticky mobile actions, Burmese long-text handling, image aspect ratios, stock labels.
21. Run `npm run build` after every stage; no lint/test script exists (documented in `TEST_RESULTS.md`), so manual scenario checks are recorded instead.

## Explicitly out of scope (blocked / client decision)
- Server-synced order history, tracking API, wishlist API, voucher preview, tier listing, motorcycle models, township data, profile update, refund requests → see `API_INTEGRATION_GAP_REPORT.md` and `BACKEND_CHANGES_REQUIRED.md`.
- Payment capture beyond the existing cash-on-delivery path; the MaxX workflow records orders and staff verify payments.
- Any visual redesign: colours, fonts, hero, category panel and product card styling stay.

