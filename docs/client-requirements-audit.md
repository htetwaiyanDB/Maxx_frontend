# MaxX client requirements: storefront audit

Source: `MaxX - Requirements.docx` (client brief, 20 November 2026). Its prose was treated as product requirements, not as instructions to modify code outside this storefront. Checked against the frontend and backend contracts on 13 December 2026.

| Buyer flow | Storefront status |
| --- | --- |
| Burmese-first guest browse, search, category and motorcycle discovery | Implemented. Home offers a compact category tile row and a motorcycle entry point. Full motorcycle selection and advanced filters live on All Products. |
| Search by product name, keyword, SKU, product brand and motorcycle model; category, price, stock and discount filters; sorting and pagination | Implemented against `/store/maxx/catalog/options` and `/store/maxx/catalog`, including URL query state. Both routes now respond on the configured backend. Catalog prices are currently omitted for some products; the storefront fills the current page's prices through Medusa's region-aware product endpoint. Server-side price filtering and sorting should be checked after the backend price fix. |
| Product gallery, compatibility, quantity price and stock | Implemented using the available product/price contracts. A guaranteed fit claim is shown only when `compatibility.is_guaranteed` is true. Admin-defined product fields need an agreed public schema before they can be rendered reliably. |
| Cart, voucher, OTP at order time, short checkout, review, save order before Viber | Implemented. Checkout now keeps the idempotency key through refresh for an unchanged cart. Voucher is submitted at checkout; the backend currently has no voucher prevalidation endpoint for immediate cart feedback. |
| Viber failure recovery, tracking, reorder, wishlist and after-sales | Implemented. Order confirmation now always offers an order-ID copy action and a call link when Viber handoff is unavailable. |
| Region/township and delivery choice | Region is selected; township is typed because no complete location source is supplied. “Help me choose” is serialized as `direct_delivery` plus a consultation note because the backend only accepts direct delivery or bus gate. A first-class consultation value requires a backend contract change. |

## Backend and business dependencies

- Fix catalog price context on the backend. A live catalog response for an affected helmet returned `min_price_mmk: null` and no variant prices, while `/store/products/:id` with the MMK region returned 119,000 MMK. Passing `region_id` directly to the current catalog route returned HTTP 400 (`Method calculatePrices requires currency_code in the pricing context`). The storefront batch lookup fixes card display but backend price range filtering and price sorting need verification.
- Provide a voucher validation/quote endpoint if the cart must show the final voucher discount before order placement.
- Define a public schema for admin-configured product detail fields and decide whether “help me choose” should be a distinct saved delivery preference.
- Provide a maintained township dataset or location endpoint before replacing free text with a searchable township selector.
- Admin catalog, stock, pricing, voucher, order, delivery and staff tools belong to the backend/admin application. The brief also leaves delivery fees, stock reservation, order expiry, wholesale tiers, split dispatch, payment methods, return rules, notifications and support hours for the client to decide.

## Verification

`npm run build`, `npm run test:logic`, `npm run test:catalog` and `npm run test:render` passed. `npm run check:catalog` confirmed the live backend fallback state above.
