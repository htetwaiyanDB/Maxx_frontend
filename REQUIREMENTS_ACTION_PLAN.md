# MaxX Requirements v1.0 — Frontend / Backend လုပ်ငန်းစာရင်း

အခြေခံစာရွက်: `MaxX - Requirements.docx` (Version 1.0 | 20 Nov 2026 | Section 1–10၊ Acceptance checklist ၂၁ ချက်၊ ဆုံးဖြတ်ရမည့်အချက် ၁၀ ချက်)
စစ်ဆေးသည့်ရက်: 2026-11-30

စစ်ဆေးခဲ့သည့် ကုဒ်:
- Frontend: `maxx-motocycle-frontend/src` (pages / components / contexts / lib)
- Backend: `maxx-medusa-backend/apps/backend/src` (`api/store/**`, `api/admin/**`, `modules/maxx/**`, `workflows`, `jobs`)

အနှစ်ချုပ်: **အရောင်းလုပ်ငန်း (browse → cart → OTP → checkout → Order ID → Viber) အပိုင်း frontend က ပြီးနေပါသည်။** ကျန်သည့် အလုပ်များသည် (က) backend က data မပေးသေးသည့် frontend အပိုင်းများ၊ (ခ) backend/store API အသစ်များ၊ (ဂ) admin panel (ဆိုင်ဝန်ထမ်းအသုံးပြုမည့် UI) ဖြစ်ပါသည်။

---

## ၁။ Frontend — ပြီးစီးပြီး (Done)

| လိုအပ်ချက် (doc) | အကောင်အထည် | ဖိုင် |
| --- | --- | --- |
| မြန်မာဘာသာ မူလ၊ အင်္ဂလိပ် toggle (§1) | မြန်မာ default + typed i18n + toggle | `src/i18n.ts`, `src/contexts/LanguageContext.tsx` |
| Guest browsing၊ မှတ်ပုံတင်မလို (§1, Step 1) | catalogue/product စာမျက်နှာများ auth မလို | `src/pages/*` |
| ဘာသာစကား၊ hotline၊ အကူအညီ လင့်များ | တစ်နေရာတည်း ထိန်းချုပ် | `src/lib/support.ts` (`09-974880709`) |
| Category ဖြင့် ရှာဖွေခြင်း၊ အမျိုးအစား tiles | header dropdown + home tiles | `SiteHeader.tsx`, `HomePage.tsx` |
| စက်ဘီးအမှတ်တံဆိပ်ဖြင့် ရှာဖွေခြင်း (brand အဆင့်) | Finder: brand → compatibility → products | `src/pages/FinderPage.tsx` |
| ကုန်ပစ္စည်း အသေးစိတ် (ဓာတ်ပုံ ၄ ပုံ၊ SKU၊ စျေးနှုန်း၊ stock၊ compatible models) | gallery + option/variant + stock | `src/pages/ProductPage.tsx` |
| Cart (＋/－၊ ဖျက်ခြင်း၊ subtotal၊ device တွင် ထိန်း) | `CartContext` + cart drawer | `src/contexts/CartContext.tsx` |
| OTP ဖြင့် အကောင့်ဖွင့်ခြင်း (email/password မလို) | OTP sheet (backend `/store/maxx/auth/otp/*`) | `src/features/auth/*` |
| OTP ပြီးနောက် cart မပျောက်ခြင်း | `cart_id` ပါ ပို့သည်၊ backend က merge လုပ်သည် | `src/lib/maxx-api.ts` |
| Checkout အနည်းဆုံး အချက်အလက် (အမည်/ဖုန်း/တိုင်းဒေသကြီး/မြို့နယ်/ပို့ဆောင်ရေးရွေးချယ်မှု) | MaxX checkout form | `src/pages/CheckoutPage.tsx` |
| အိမ်အမှတ်/ဂိတ် အတိအကျ မတောင်းခြင်း | Viber တွင် အတည်ပြုမည်ဟု ရှင်းလင်းစွာ ဖော်ပြ | `CheckoutPage.tsx`, `i18n.ts` |
| Order ID ကို Viber မဖွင့်မီ သိမ်းခြင်း | backend `POST /store/maxx/checkout` | `maxx-api.ts` |
| Viber handoff + Copy Order ID + ဖုန်းခေါ်ရန် fallback | confirmation card + `support.ts` | `src/pages/OrderConfirmationPage.tsx` |
| ထပ်ခါထပ်ခါ နှိပ်/refresh လုပ်လျှင် order မပွားခြင်း | `idempotency_key` + `replayed` | `maxx-api.ts`, checkout |
| အော်ဒါတိုးတက်မှု timeline + payment/delivery သီးခြား label | 6-step timeline + status chip များ | `OrdersPage.tsx`, `i18n.ts` |
| ပြန်ဝယ်ခြင်း (Reorder) — လက်ရှိစျေး/stock ပြန်စစ် | `reorder` logic + skipped items အစီရင်ခံ | `OrdersPage.tsx` |
| After-sales တောင်းဆိုခြင်း (မှား/ပျက်စီး/ပျောက်/မရောက်/return) | `AfterSalesForm` → `/store/orders/:id/after-sales` | `src/features/orders/AfterSalesForm.tsx` |
| Wishlist (device-local) | `WishlistContext` + `/wishlist` | `WishlistContext.tsx` |
| မြန်မာ error စာသားများ (backend code → မြန်မာ) | code mapping | `src/lib/errors.ts` |
| Build / logic / render စမ်းသပ်မှု | `npm run build`, `test:logic` 6/6, `test:render` 7/7 | `scripts/*` |

---

## ၂။ Frontend — Backend မလိုဘဲ ယခု ချက်ချင်း လုပ်နိုင်သည်

| # | အလုပ် | ဘာကြောင့် (doc) | ဖိုင်/နေရာ | အခြေအနေ |
| --- | --- | --- | --- | --- |
| F1 | **အောက်ခြေ navigation bar** (ပင်မ / အမျိုးအစား / ရှာဖွေ / ဈေးခြင်း / အော်ဒါ) — မိုဘိုင်းတွင် အမြဲမြင်ရ | Step 1, §3 "simple bottom navigation" | `src/components/layout/BottomNav.tsx`, `src/App.tsx`, `src/app.css` | ✅ ပြီး (≤700px တွင် ပြ) |
| F2 | **ဖောက်သည်မြင်ရမည့် ၁၂ အဆင့် timeline** (Order received → Waiting for confirmation → Waiting for payment → Payment checking → Payment confirmed → Preparing → Ready for dispatch → Handed to transport → Arrived/Ready to collect → Delivered/Collected → Completed → Cancelled) ကို လက်ရှိ ၆ ဆင့်နေရာတွင် အစားထိုး/တိုးချဲ့ | §5.1 | `src/features/orders/OrderTimeline.tsx`, `src/lib/order-view.ts`, `i18n.ts` | ✅ ၁၂ ဆင့် + ပယ်ဖျက်မှု terminal |
| F3 | **မူဝါဒ/အကူအညီ စာမျက်နှာများ** — `/policies/delivery`, `/policies/return-refund`, `/about`, `/contact`, `/faq` (လက်ရှိ `/#about`, `/#contact`, `/#help` anchor များကို အစားထိုး) | §3 After-sales, §6.7, §7 Refunds/returns | `src/pages/InfoPage.tsx`, `src/content/infoPages.ts`, `src/App.tsx`, `SiteFooter.tsx` | ✅ ပြီး |
| F4 | **Track Order စာမျက်နှာ (Order ID + ဖုန်းနံပါတ်)** — form UI + "Copy Order ID" + ဖုန်းခေါ်/Viber fallback | Step 13, §7 Tracking privacy | `src/pages/TrackOrderPage.tsx` | ✅ B3 နှင့် ချိတ်ပြီး |
| F5 | Order confirmation တွင် "ဖောက်သည်အတည်ပြုရန် စောင့်နေသည်" အခြေအနေ ရှင်းလင်းချက် + နောက်မှ Viber ပြန်ဖွင့်နိုင်ကြောင်း စာသား | §4.3 "Customer closes Viber" | `src/components/checkout/OrderConfirmation.tsx`, `i18n.ts` | ✅ ပြီး |
| F6 | "ကျွန်ုပ်၏စက်ဘီး" (saved motorcycle) ကို device တွင် သိမ်း၊ account နှင့် ချိတ်ရန် hook ပြင်ဆင် | Step 2 "My Motorcycle" | `FinderPage.tsx`, `ProfileCard` | ⚠️ အပိုင်းအစ |
| F7 | ကိုက်ညီမှု စာသား — `is_guaranteed = false` ဖြစ်လျှင် "အတည်ပြုနိုင်သည်" မဟုတ်ဘဲ "ဆိုင်နှင့် အတည်ပြုပါ" ဟု ပြမည် | Step 2, D4 | `ProductPage.tsx`, `FinderPage.tsx` | ✅ `compatibilityConfirmWithShop` |
| F8 | Accessibility/mobile QA — tap target ≥44px၊ စာလုံးအရွယ်၊ contrast၊ ပုံ lazy-load | §1 "readable on common mobile" | `styles.css` | ⚠️ QA လိုသည် |
| F9 | စျေးနှုန်း tier ဇယား (1–4 / 5–9 / 10+) ကို ပြရန် component အသင့်ပြင်ဆင် (data မရှိလျှင် မပြပါ) | Step 4 | `ProductPage.tsx` | ⛔ backend လို |

---

## ၃။ Frontend — Backend endpoint ရမှ လုပ်နိုင်သည်

| # | Frontend လုပ်ငန်း | လိုအပ်သော Backend endpoint | လက်ရှိ |
| --- | --- | --- | --- |
| F10 | My Orders ကို စက်တွင်းမှမဟုတ် server မှ ပြခြင်း၊ အော်ဒါအသေးစိတ် ပြန်ဖွင့်ခြင်း | `GET /store/maxx/orders` (customer Bearer) | ✅ ချိတ်ပြီး (limit/offset/status) |
| F11 | အော်ဒါတစ်ခု အသေးစိတ် (timeline၊ payment/delivery၊ ပို့ဆောင်ရေး အချက်အလက်၊ ပြေစာပုံ) | `GET /store/maxx/orders/:id` | ✅ ချိတ်ပြီး (id / MAXX-…) |
| F12 | ဖုန်းနံပါတ်ဖြင့် အော်ဒါ ရှာဖွေခြင်း (အကောင့်မရှိလျှင်) | `POST /store/maxx/orders/track {display_id, phone_number}` | ✅ ချိတ်ပြီး (masked phone/location) |
| F13 | စက်ဘီး model ရွေးချယ်ခြင်း (brand → model → year) | `GET /store/maxx/motorcycle-models?brand_id=` | ✅ ချိတ်ပြီး |
| F14 | ကုန်ပစ္စည်းတစ်ခုချင်း ကိုက်ညီသော စက်ဘီးများ ပြခြင်း | `GET /store/maxx/compatibility?product_id=` | ✅ ချိတ်ပြီး |
| F15 | Product detail တွင် admin သတ်မှတ်သည့် field များ (size၊ material၊ အာမခံ…) dynamic ပြခြင်း | `GET /store/maxx/products/:id/attributes` | ⛔ မရှိ |
| F16 | Voucher ကို order မတင်မီ စမ်းစစ်ခြင်း ("ဘာကြောင့် မရသလဲ" ပြရန်) | `POST /store/maxx/vouchers/validate` | ⛔ မရှိ |
| F17 | ပမာဏအလိုက် စျေးနှုန်း tier ဇယား + cart ပြန်တွက်ခြင်း | `GET /store/maxx/pricing/tiers?variant_id=` + cart totals တွင် tier ကျင့်သုံး | ⛔ tier တစ်ခုတည်း ပြန်သည် |
| F18 | တိုင်းဒေသကြီး / မြို့နယ် ရှာနိုင်သော dropdown | `GET /store/maxx/locations` | ⛔ လက်ဖြင့် ရိုက်နေရသည် |
| F19 | Wishlist ကို အကောင့်နှင့် ချိတ်ခြင်း | `GET/POST/DELETE /store/maxx/wishlist` | ⛔ device သာ |
| F20 | Profile (အမည်/ဖုန်း ပြင်ခြင်း) | `POST /store/customers/me` | ⛔ မရှိ |
| F21 | Refund/return တောင်းဆိုမှု အခြေအနေ ကြည့်ခြင်း | `GET /store/maxx/after-sales` | ⚠️ တောင်းဆိုခြင်းသာ ရ |

### ၃.၁ Backend — Store API အသစ် (ဖောက်သည် ဘက် လိုအပ်ချက်)

| # | Method / Path | ရည်ရွယ် | ဦးစားပေး |
| --- | --- | --- | --- |
| B1 | `GET /store/maxx/orders` (customer Bearer) | My Orders / order history | **P0** |
| B2 | `GET /store/maxx/orders/:id` (customer Bearer) | အော်ဒါအသေးစိတ် + timeline + ပြေစာပုံ | **P0** |
| B3 | `POST /store/maxx/orders/track {display_id, phone_number}` | အကောင့်မရှိဘဲ ရှာခြင်း (ဖုန်း/လိပ်စာ ဖျောက်ရမည်) | **P0** |
| B4 | `GET /store/maxx/motorcycle-models?brand_id=` | brand → model ရွေးချယ်မှု | **P0** |
| B5 | `GET /store/maxx/compatibility?product_id=` (သို့) product response တွင် `compatible_models` | product ကိုက်ညီမှု | **P0** |
| B6 | `POST /store/maxx/vouchers/validate` | order မတင်မီ voucher စစ်ဆေးမှု | **P1** |
| B7 | `GET /store/maxx/pricing/tiers?variant_id=` | tier ဇယား ပြခြင်း | **P1** |
| B8 | `GET /store/maxx/locations` | Region/Township dropdown | **P1** |
| B9 | `GET /store/maxx/products/:id/attributes` | admin-configurable field များ | **P1** |
| B10 | `GET/POST/DELETE /store/maxx/wishlist` | wishlist account ချိတ်ခြင်း | **P2** |
| B11 | `POST /store/customers/me` | အမည်/ဖုန်း ပြင်ခြင်း | **P2** |
| B12 | `GET /store/maxx/after-sales` | after-sales case အခြေအနေ | **P2** |



မှတ်ချက် — လက်ရှိ store route များ (ရှိပြီး အလုပ်လုပ်နေသည်):
`auth/otp/send`, `auth/otp/verify`, `brands`, `compatibility`, `pricing`, `checkout`,
`orders/:id/cancel`, `orders/:id/viber-handoff`, `orders/:id/after-sales`။

---

## ၄။ Backend — Admin (ဆိုင်ဝန်ထမ်း အလုပ်လုပ်နိုင်ရန်) လိုအပ်ချက်

### ၄.၁ ရှိပြီးသား (Done) admin route များ
- `POST /admin/maxx/orders/:id/confirm-details` — Viber အတည်ပြုချက် (delivery details + final total)
- `POST /admin/maxx/orders/:id/verify-payment` — ငွေလွှဲ စစ်ဆေး → `paid` (screenshot တစ်ခုတည်းဖြင့် paid မဖြစ်)
- `POST /admin/maxx/orders/:id/payment-proof` — ငွေလွှဲ အထောက်အထား မှတ်တမ်း
- `POST /admin/maxx/orders/:id/fulfillment-stage` — ပြင်ဆင်/ထုပ်ပိုး အဆင့်
- `POST /admin/maxx/orders/:id/delivery-status` — delivery status အဆင့်များ
- `POST /admin/maxx/orders/:id/dispatch` — ပို့ဆောင်ရေး ပေးအပ် (bus gate: transport, gate, receiver, consignment ref + **ပြေစာပုံ URL** မဖြစ်မနေ)
- `POST /admin/maxx/orders/:id/cancel`, `packing-slip-data`, `resolve-refund`
- `POST /admin/maxx/after-sales/:id/resolve`
- `GET/POST /admin/maxx/compatibilities`, `motorcycle-brands`, `motorcycle-models`
- `GET /admin/maxx/reports`, `GET /admin/maxx/reports/orders-csv`
- Jobs: `expire-stale-orders`, `release-expired-reservations`; Subscriber: `maxx-notification-dispatcher`; Model: `maxx-audit-event` (staff + timestamp)

### ၄.၂ Admin — လိုအပ်သေးသည် (အရေးကြီးစဉ်အတိုင်း)

| # | လိုအပ်ချက် (doc §6) | လက်ရှိ | လုပ်ရမည့်အလုပ် |
| --- | --- | --- | --- |
| A1 | **အော်ဒါ ရှာဖွေ/စာရင်း ကြည့်ခြင်း** — Order ID၊ ဖုန်း၊ အမည်၊ ရက်စွဲ (§6.4) | ⛔ `GET /admin/maxx/orders` နှင့် `GET .../:id` မရှိ → CS က order ရှာမရ | list + detail route (status/payment/delivery/date/phone filter) |
| A2 | **Admin panel UI (Medusa Admin extension)** — MaxX order list/detail၊ status ပြောင်း၊ ပြေစာပုံ တင် | ⛔ `src/admin` တွင် i18n သာ ရှိ၊ page/widget မရှိ | Admin page/widget ဖန်တီးခြင်း |
| A3 | အော်ဒါ မှတ်စု၊ ဝန်ထမ်းတာဝန်ခွဲဝေ၊ ပြင်ဆင်မှု မှတ်တမ်း (§6.4) | ⛔ route မရှိ | `PATCH /admin/maxx/orders/:id` + audit |
| A4 | **Voucher စီမံခန့်ခွဲခြင်း** (§6.3) | ⛔ CRUD မရှိ (model သာ) | `GET/POST/PATCH/DELETE /admin/maxx/vouchers` |
| A5 | **ပမာဏအလိုက် စျေးနှုန်း tier စီမံခြင်း** (§6.2) | ⛔ CRUD မရှိ (model သာ) | `GET/POST/DELETE /admin/maxx/quantity-tiers` |
| A6 | **Product configurable field** (§6.1) | ⛔ CRUD မရှိ (model ၂ ခု ရှိ) | `GET/POST/PATCH/DELETE /admin/maxx/product-attributes` + values |
| A7 | **ပို့ဆောင်ရေး စီမံခန့်ခွဲမှု** — transport company၊ bus gate၊ delivery zone၊ ဇုန်အလိုက် ခဏ (§6.6) | ⛔ model လုံးဝ မရှိ | model + CRUD + admin UI + checkout/dispatch validate |
| A8 | **အကြောင်းအရာ စီမံခန့်ခွဲမှု** — banner, About, delivery/return policy, label (§6.7) | ⛔ model မရှိ | content model + CRUD + public read endpoint |
| A9 | ဖောက်သည်ရှာဖွေခြင်း (verified phone) + အကောင့်ပိတ် (§6.7) | ⚠️ core customer list ရှိ၊ phone ဖြင့် ရှာမရ | `GET /admin/maxx/customers?phone=` |
| A10 | Dashboard/report — best seller၊ low stock၊ voucher usage (§6.8) | ⚠️ summary + CSV သာ | report တိုးချဲ့ |
| A11 | Role-based permission (§6.9) | ⚠️ env list ဖြင့် group ၄ ခု | Medusa RBAC နှင့် ချိတ် |
| A12 | Status ↔ customer-facing wording config (§5.2) | ⛔ | status mapping config |
| A13 | Bulk import/export product/stock (§6.1) | ⛔ | CSV import/export |


---

## ၅။ လုပ်ငန်း စည်းမျဉ်း (Backend logic) လိုအပ်ချက်

| စည်းမျဉ်း (doc §7) | လက်ရှိ | လုပ်ရမည် |
| --- | --- | --- |
| Order ID ထုတ်ခြင်း၊ Viber မတိုင်မီ သိမ်းခြင်း | ✅ `display_id` | — |
| ထပ်ခါတလဲလဲ order မဖြစ်ခြင်း | ✅ `idempotency_key` + replay | — |
| Price snapshot | ✅ `items_snapshot` | — |
| Stock ပြန်စစ်ခြင်း (တင်ချိန် + အတည်ပြုချိန်) | ⚠️ တင်ချိန်သာ | confirm-details တွင် ထပ်စစ် |
| Stock reservation + သက်တမ်းကုန်လျှင် ပြန်လွှတ် | ✅ job ရှိ | မိနစ်သတ်မှတ်ချက် အတည်ပြု |
| ပို့ဆောင်ခ မသိလျှင် "အတည်ပြုရန်" ပြ | ✅ frontend စာသား | ဇုန်အလိုက် ခဏ (A7) |
| Payment evidence ≠ paid | ✅ verify-payment သီးခြား | — |
| ပယ်ဖျက်ခြင်း စည်းမျဉ်း | ⚠️ customer cancel route ရှိ | ဘယ်အချိန်အထိ ပယ်ဖျက်နိုင် သတ်မှတ် |
| Refund/return | ⚠️ after-sales + resolve-refund ရှိ | customer ဘက် အခြေအနေ ကြည့်နိုင် (B12) |
| Tracking privacy | ⛔ track endpoint မရှိ | ဖုန်းနံပါတ် verify + data ဖျောက် |
| မြန်မာစာသား (status/error/OTP) | ✅ frontend mapping | code အသစ်များ ထပ်ဖြည့် |

---

## ၆။ ဆိုင်ပိုင်ရှင် ဆုံးဖြတ်ရမည့်အချက် ၁၀ (doc §10)

| # | ဆုံးဖြတ်ချက် | မဆုံးဖြတ်လျှင် ဘာဖြစ်မလဲ |
| --- | --- | --- |
| D1 | ပို့ဆောင်ခ — ဇုန်အလိုက် ပုံသေ / Viber လက်ဖြင့် / နှစ်မျိုးပေါင်း | checkout တွင် ခဏ ပြရန် မသိ |
| D2 | ငွေမပေးရသေးသည့် order က stock ကြိုကိုင်မလား၊ ဘယ်နှစ်မိနစ် | reservation job ချိန်ညှိရမည် |
| D3 | Order သက်တမ်းကုန်ချိန် | `expire-stale-orders` သတ်မှတ်ချက် |
| D4 | Wholesale tier — SKU / variant / အုပ်စု | tier တွက်ချက်မှု မှားနိုင် |
| D5 | အော်ဒါတစ်ခုကို အပိုင်းခွဲ ပို့နိုင်မလား | dispatch model ပြောင်းရမည် |
| D6 | လက်ခံသည့် ငွေပေးချေနည်းနှင့် အညွှန်ကြားချက် | payment instructions စာသား |
| D7 | Return/refund စည်းကမ်း | policy စာမျက်နှာ မရေးနိုင် |
| D8 | အသိပေးချက် ချန်နယ်နှင့် အချိန် | notification template |
| D9 | Support ဖွင့်/ပိတ်ချိန် | homepage/footer စာသား |
| D10 | Product data ကို ဘယ်သူ ထိန်းမလဲ | admin training/ownership |

---

## ၇။ Acceptance checklist (§9) လက်ရှိ အနေအထား

| # | Checklist | အခြေအနေ |
| --- | --- | --- |
| 1 | မှတ်ပုံမတင်ဘဲ browse | ✅ |
| 2 | မြန်မာ default၊ မိုဘိုင်းတွင် ဖတ်ရလွယ် | ✅ (device QA လို) |
| 3 | Category + compatible motorcycle ဖြင့် ရှာ | ⚠️ category ✅ / model ⛔ (B4) |
| 4 | ပုံ ၄ ပုံ + configurable field | ⚠️ ပုံ ✅ / field ⛔ (B9, A6) |
| 5 | စျေးနှုန်း/stock မှန် | ✅ |
| 6 | ပမာဏအလိုက် စျေး ပြန်တွက် | ⛔ (B7 + cart tier) |
| 7 | Voucher မှန်/မမှန် ရှင်းလင်းစွာ | ⚠️ order တင်ချိန်သာ (B6) |
| 8 | Cart ထည့်/ပြင်/ဖျက် | ✅ |
| 9 | ဖုန်း + OTP သာ | ✅ (mock OTP) |
| 10 | OTP ပြီး cart မပျောက် | ✅ (live စမ်းရန်) |
| 11 | Checkout အချက် ၅ ခုသာ | ✅ |
| 12 | လိပ်စာ/ဂိတ် အတင်းမတောင်း | ✅ |
| 13 | Viber မတိုင်မီ Order ID သိမ်း | ✅ |
| 14 | Viber မဖွင့်နိုင်လျှင် copy + call | ✅ |
| 15 | ထပ်နှိပ်လျှင် order မပွား | ✅ |
| 16 | CS က admin တွင် order ရှာ/update | ⛔ (A1, A2) |
| 17 | Screenshot တစ်ခုတည်းဖြင့် paid မဖြစ် | ✅ |
| 18 | Timeline + dispatch/ပြေစာ အချက်အလက် | ⚠️ timeline ✅ / ပြေစာ ⛔ (B2) |
| 19 | ယခင် order ကြည့် + reorder | ⚠️ device-local သာ (B1) |
| 20 | Admin က catalogue/stock/voucher/order/payment/delivery/content စီမံ | ⛔ (A4–A8) |
| 21 | အရေးကြီးပြောင်းလဲမှု staff + အချိန် မှတ်တမ်း | ✅ audit event |

**အနှစ်ချုပ်:** ၂၁ ချက်အနက် ✅ ၁၃ ချက်၊ ⚠️ ၅ ချက်၊ ⛔ ၃ ချက်။


---

## ၈။ ဦးစားပေး အစီအစဉ်

**Sprint 1 — Frontend သာ (backend မလို)**
1. F1 အောက်ခြေ navigation
2. F2 ၁၂ အဆင့် timeline + status စာသား
3. F3 မူဝါဒ/အကူအညီ စာမျက်နှာ
4. F4 Track Order UI (endpoint မရှိကြောင်း ရှင်းလင်းစွာ ပြ)
5. F5/F6/F7 စာသားနှင့် UX ပြင်ဆင်မှု

**Sprint 2 — Backend core (ဖောက်သည်ဘက်)**
1. B1/B2/B3 (order list / detail / track) ← CS နှင့် ဖောက်သည်အတွက် အရေးအကြီးဆုံး
2. B4/B5 (motorcycle models + product compatibility)
3. B6/B7/B8 (voucher validate / tier list / locations)

**Sprint 3 — Admin panel**
1. A1/A2 (order list + detail + Admin UI extension)
2. A3 (notes/assign)
3. A4/A5/A6 (voucher, tier, attribute CRUD)
4. A7 (delivery zones / bus gates / transport)

**Sprint 4 — ပြီးစီးမှု**
1. A8 content management + F3 နှင့် ချိတ်ခြင်း
2. B9–B12 (attributes read / wishlist sync / profile / after-sales status)
3. A10–A13 (reports, RBAC, status wording config, bulk import)

---

## ၉။ လက်ရှိ ပိတ်ဆို့နေသည့် အချက်

- Frontend သည် B1–B5 store route များနှင့် ချိတ်ဆက်ပြီးဖြစ်သည်၊ သို့သော် Backend `http://localhost:9000` ပိတ်ထားသဖြင့် live end-to-end စမ်းသပ်မှု မပြုလုပ်နိုင်သေးပါ။
- Order confirmation တွင် ပြသည့် hotline သည် backend `VIBER_SUPPORT_PHONE` မှ လာသည် → `+959974880709` ဟု backend env တွင် သတ်မှတ်ရန် လို။
- Admin panel UI မရှိသေးသဖြင့် CS ဝန်ထမ်းသည် order ကို လက်ရှိတွင် ရှာမရနိုင်ပါ — **ဤအချက်သည် launch ကို ပိတ်ဆို့သည်။**

---

## ၁၀။ Sprint 1 ပြီးစီးမှု (2026-11-30)

| အလုပ် | အကောင်အထည်ဖော်ခဲ့သည့် ဖိုင်များ |
| --- | --- |
| F1 အောက်ခြေ navigation | `src/components/layout/BottomNav.tsx`, `src/App.tsx`, `src/app.css` |
| F2 ၁၂ အဆင့် timeline | `src/features/orders/OrderTimeline.tsx`, `src/lib/order-view.ts`, `src/i18n.ts` |
| F3 မူဝါဒ/အကူအညီ စာမျက်နှာ | `src/pages/InfoPage.tsx`, `src/content/infoPages.ts`, `src/lib/router.ts`, `src/components/layout/SiteFooter.tsx`, `SiteHeader.tsx` |
| F4 အော်ဒါ ခြေရာခံ စာမျက်နှာ | `src/pages/TrackOrderPage.tsx`, `src/lib/maxx-api.ts` |
| F5 confirmation ရှင်းလင်းချက် | `src/components/checkout/OrderConfirmation.tsx`, `src/i18n.ts` |
| F10/F11 My Orders + detail | `src/pages/OrdersPage.tsx`, `src/features/orders/DispatchPanel.tsx`, `src/features/orders/AfterSalesForm.tsx` |
| F12 track API client | `src/lib/maxx-api.ts` (`trackMaxxOrder`) |
| F13/F14 မော်ဒယ် + ကိုက်ညီမှု | `src/pages/FinderPage.tsx`, `src/pages/ProductPage.tsx`, `src/lib/maxx-api.ts` |
| စမ်းသပ်မှု | `npm run build` ✅ · `npm run test:logic` 10/10 ✅ · `npm run test:render` 13/13 ✅ |

