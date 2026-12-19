/**
 * Pure-logic tests for the storefront helpers.
 *
 * Run: node scripts/logic-tests.mjs
 */
import { build } from 'esbuild'
import path from 'node:path'
import { createRequire } from 'node:module'

const outfile = path.resolve('scripts/.tmp/logic-entry.cjs')

await build({
  entryPoints: [path.resolve('scripts/logic-entry.ts')],
  bundle: true,
  outfile,
  platform: 'node',
  format: 'cjs',
  logLevel: 'silent',
  external: ['react', 'react-dom'],
  define: {
    'import.meta.env': JSON.stringify({
      VITE_MEDUSA_BACKEND_URL: 'http://localhost:9000',
      VITE_MEDUSA_PUBLISHABLE_KEY: 'pk_smoke_test',
    }),
  },
})

const lib = createRequire(import.meta.url)(outfile)

let failures = 0
const check = (name, fn) => {
  try {
    fn()
    console.log(`PASS ${name}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${name} — ${error instanceof Error ? error.message : String(error)}`)
  }
}
const assert = (condition, message) => {
  if (!condition) throw new Error(message)
}
const equal = (actual, expected, label) => {
  assert(
    JSON.stringify(actual) === JSON.stringify(expected),
    `${label}: expected ${JSON.stringify(expected)}, got ${JSON.stringify(actual)}`,
  )
}

const product = lib.mapStoreProduct({
  id: 'prod_1',
  title: 'Full Face Helmet',
  handle: 'full-face-helmet',
  description: '<p>DOT approved</p>',
  thumbnail: 'https://cdn.example/helmet.jpg',
  images: [{ url: 'https://cdn.example/helmet.jpg' }, { url: 'https://cdn.example/helmet-side.jpg' }],
  categories: [{ id: 'cat_1', name: 'Helmets & Protection' }],
  options: [{ id: 'opt_1', title: 'Size', values: [{ value: 'M' }, { value: 'L' }] }],
  variants: [
    {
      id: 'var_1',
      title: 'M',
      sku: 'MX-HLM-001-M',
      inventory_quantity: 4,
      manage_inventory: true,
      calculated_price: { calculated_amount: 50000, original_amount: 60000, currency_code: 'mmk' },
      options: [{ value: 'M', option_id: 'opt_1' }],
    },
    {
      id: 'var_2',
      title: 'L',
      sku: 'MX-HLM-001-L',
      inventory_quantity: 0,
      manage_inventory: true,
      calculated_price: { calculated_amount: 50000, original_amount: null, currency_code: 'mmk' },
      options: [{ value: 'L', option_id: 'opt_1' }],
    },
  ],
  tags: [{ value: 'best_seller' }],
  metadata: { brand: 'HJC' },
  created_at: '2026-01-02T00:00:00.000Z',
})

check('maps a Medusa product to the storefront view model', () => {
  equal(product.brand, 'HJC', 'brand')
  equal(product.categoryName, 'Helmets & Protection', 'category')
  equal(product.price, 50000, 'price')
  equal(product.originalPrice, 60000, 'original price')
  equal(product.images.length, 2, 'deduped images')
  equal(product.sku, 'MX-HLM-001-M', 'primary sku')
  equal(product.isBestSeller, true, 'best seller flag')
  equal(product.options[0].values, ['M', 'L'], 'option values')
  equal(product.variants[0].optionValues.opt_1, 'M', 'variant option value')
  equal(product.inStock, true, 'in stock with one sellable variant')
  equal(product.inventoryQuantity, 4, 'managed inventory total')
})

check('matches a variant to the selected option value', () => {
  equal(lib.findMatchingVariant(product.variants, { opt_1: 'M' }, product.options)?.id, 'var_1', 'M match')
  equal(lib.findMatchingVariant(product.variants, { opt_1: 'L' }, product.options)?.id, 'var_2', 'L match')
  equal(lib.findMatchingVariant(product.variants, { opt_1: 'XL' }, product.options), null, 'no match')
  equal(lib.findMatchingVariant(product.variants, {}, product.options)?.id, 'var_1', 'default variant')
})

check('defaults to a sellable variant when the first one is out of stock', () => {
  const reversed = lib.mapStoreProduct({
    id: 'prod_stock',
    title: 'Helmet',
    variants: [
      { id: 'sold_out', title: 'M', inventory_quantity: 0, manage_inventory: true, calculated_price: { calculated_amount: 40000 } },
      { id: 'available', title: 'L', inventory_quantity: 3, manage_inventory: true, calculated_price: { calculated_amount: 50000 } },
    ],
  })
  equal(reversed.inStock, true, 'product stock')
  equal(reversed.price, 50000, 'displayed price belongs to the sellable variant')
  equal(lib.findMatchingVariant(reversed.variants, {}, reversed.options)?.id, 'available', 'default variant')
})

check('parses the storefront routes', () => {
  equal(lib.parseRoute('/'), { name: 'home' }, 'home')
  equal(lib.parseRoute('/products/'), { name: 'catalog' }, 'catalog with slash')
  equal(lib.parseRoute('/product/prod_1'), { name: 'product', id: 'prod_1' }, 'product')
  equal(lib.parseRoute('/product/%E0%A'), { name: 'product', id: '%E0%A' }, 'malformed path does not crash')
  equal(lib.parseRoute('/orders/MAXX-261129-ABCDEF'), { name: 'orders', id: 'MAXX-261129-ABCDEF' }, 'order detail')
  equal(lib.parseRoute('/orders'), { name: 'orders', id: null }, 'orders list')
  equal(lib.parseRoute('/finder'), { name: 'finder' }, 'finder')
  equal(lib.parseRoute('/wishlist'), { name: 'wishlist' }, 'wishlist')
  equal(lib.parseRoute('/track'), { name: 'track' }, 'track order')
  equal(lib.parseRoute('/about'), { name: 'info', page: 'about' }, 'about')
  equal(lib.parseRoute('/contact'), { name: 'info', page: 'contact' }, 'contact')
  equal(lib.parseRoute('/faq'), { name: 'info', page: 'faq' }, 'faq')
  equal(
    lib.parseRoute('/policies/delivery'),
    { name: 'info', page: 'delivery-policy' },
    'delivery policy',
  )
  equal(
    lib.parseRoute('/policies/return-refund'),
    { name: 'info', page: 'return-refund-policy' },
    'return policy',
  )
})

check('normalises Myanmar phone input to E.164', () => {
  equal(lib.normalizeMyanmarPhone('၀၉ ၁၂၃ ၄၅၆ ၇၈၉'), '+959123456789', 'myanmar digits')
  equal(lib.normalizeMyanmarPhone('09 123 456 789'), '+959123456789', 'local 09')
  equal(lib.normalizeMyanmarPhone('+95 9 123 456 789'), '+959123456789', 'already E.164')
  equal(lib.normalizeMyanmarPhone('959123456789'), '+959123456789', 'country code without plus')
})

check('fills templates and formats MMK', () => {
  equal(lib.fillTemplate('{count} products', { count: 3 }), '3 products', 'template')
  equal(lib.fillTemplate('{count} မျိုး', {}), '{count} မျိုး', 'missing value stays')
  assert(lib.formatMmk(1500, 'my').includes('ကျပ်'), 'Burmese currency suffix')
  assert(lib.formatMmk(1500, 'my').includes('1,500'), 'thousands separator')
  assert(lib.formatMmk(1500, 'en').includes('Ks'), 'English currency suffix')
})

check('shows Burmese month names in order dates', () => {
  const date = lib.formatDate('2026-12-01T15:54:00', 'my')
  assert(date.includes('ဒီဇင်ဘာ'), 'Burmese December label')
  assert(!date.includes('Dec'), 'no English month fallback')
  equal(lib.formatDate('invalid', 'my'), '—', 'invalid date fallback')
})

check('maps backend error codes to customer text', () => {
  const my = lib.describeError({ code: 'PHONE_VERIFICATION_REQUIRED' }, 'my', 'fallback')
  const en = lib.describeError({ code: 'PHONE_VERIFICATION_REQUIRED' }, 'en', 'fallback')
  assert(my !== 'fallback' && /[\u1000-\u109F]/.test(my), 'Burmese message')
  assert(en !== 'fallback' && !/[\u1000-\u109F]/.test(en), 'English message')
  equal(lib.describeError({ code: 'SOMETHING_UNKNOWN' }, 'en', 'fallback'), 'fallback', 'unknown code falls back')
  equal(lib.describeError(new TypeError('fetch failed'), 'en', 'fallback'), 'The server could not be reached. Check your connection and try again.', 'network error')
})

check('derives the customer timeline stage from order statuses', () => {
  equal(
    lib.deriveTimelineStage({ orderStatus: 'awaiting_customer_confirmation' }),
    'waiting_for_confirmation',
    'awaiting confirmation',
  )
  equal(lib.deriveTimelineStage({ orderStatus: 'awaiting_payment' }), 'waiting_for_payment', 'awaiting payment')
  equal(
    lib.deriveTimelineStage({ orderStatus: 'awaiting_payment', paymentStatus: 'verification_pending' }),
    'payment_checking',
    'payment checking',
  )
  equal(
    lib.deriveTimelineStage({ orderStatus: 'packed', paymentStatus: 'paid' }),
    'ready_for_dispatch',
    'packed',
  )
  equal(
    lib.deriveTimelineStage({ orderStatus: 'dispatched', deliveryStatus: 'in_transit' }),
    'handed_to_transport',
    'in transit',
  )
  equal(
    lib.deriveTimelineStage({ orderStatus: 'completed', deliveryStatus: 'delivered_collected' }),
    'completed',
    'completed',
  )
  equal(lib.deriveTimelineStage({ orderStatus: 'cancelled' }), 'cancelled', 'cancelled')
})

check('builds a cancelled timeline that stops at the cancellation', () => {
  const events = [
    { stage: 'order_received', action: 'order.created', occurred_at: null, note: null },
    { stage: 'waiting_for_confirmation', action: 'order.confirm_details', occurred_at: null, note: null },
    { stage: 'cancelled', action: 'order.cancelled', occurred_at: null, note: 'Customer changed mind' },
  ]
  const progress = lib.timelineProgress(events, 'waiting_for_confirmation')
  equal(progress.cancelled, true, 'cancelled flag')
  equal(progress.activeStage, 'cancelled', 'active stage')
  equal(progress.stages[progress.stages.length - 1], 'cancelled', 'terminal stage')
  assert(!progress.stages.includes('delivered'), 'later stages are hidden')
  assert(progress.stages.includes('order_received'), 'reached stage is kept')
})

check('shows only received + cancelled when a device order was cancelled', () => {
  const progress = lib.timelineProgress([], 'cancelled')
  equal(progress.stages, ['order_received', 'cancelled'], 'stages')
  equal(progress.activeIndex, 1, 'active index')
})

check('labels every timeline stage in Burmese and English', () => {
  assert(/[\u1000-\u109F]/.test(lib.timelineStageLabel('payment_confirmed', 'my')), 'Burmese label')
  equal(lib.timelineStageLabel('payment_confirmed', 'en'), 'Payment confirmed', 'English label')
  equal(lib.timelineStageLabel('unknown_stage', 'en'), 'unknown_stage', 'unknown stage falls through')
})

check('collapses the internal stages into four customer stages', () => {
  equal(lib.customerStageOf('payment_confirmed'), 'processing', 'verified payment is processing')
  equal(lib.customerStageOf('handed_to_transport'), 'shipping', 'gate hand-off is shipping')
  equal(lib.customerStageOf('cancelled'), null, 'cancelled has no stage')

  const placed = lib.customerProgress([], 'waiting_for_payment')
  equal(placed.stages, ['placed', 'processing', 'shipping', 'completed'], 'exactly four stages')
  equal(placed.activeIndex, 0, 'awaiting payment is still stage one')
  equal(placed.cancelled, false, 'not cancelled')

  const packing = lib.customerProgress([], 'ready_for_dispatch')
  equal(packing.current, 'processing', 'packed is processing')
  equal([...packing.reached], ['placed', 'processing'], 'earlier stages are implied')

  const shipped = lib.customerProgress([], 'handed_to_transport')
  equal(shipped.current, 'shipping', 'in transit is shipping')

  const events = [
    { stage: 'order_received', action: 'order.created', occurred_at: null, note: null },
    { stage: 'payment_checking', action: 'payment.check', occurred_at: null, note: null },
    { stage: 'payment_confirmed', action: 'payment.confirmed', occurred_at: null, note: null },
    { stage: 'handed_to_transport', action: 'dispatch.handed', occurred_at: null, note: null },
  ]
  const audited = lib.customerProgress(events, 'order_received')
  equal(audited.activeIndex, 2, 'audit rows win over the fallback')
  equal([...audited.reached], ['placed', 'processing', 'shipping'], 'reached stages')

  const cancelled = lib.customerProgress(
    [
      { stage: 'order_received', action: 'order.created', occurred_at: null, note: null },
      { stage: 'preparing', action: 'order.packing', occurred_at: null, note: null },
      { stage: 'cancelled', action: 'order.cancelled', occurred_at: null, note: 'Changed mind' },
    ],
    'cancelled',
  )
  equal(cancelled.cancelled, true, 'cancelled flag')
  equal(cancelled.activeIndex, 1, 'stops at the last reached stage')
  assert(![...cancelled.reached].includes('shipping'), 'later stages are never marked done')

  const deviceCancelled = lib.customerProgress([], 'cancelled')
  equal(deviceCancelled.activeIndex, 0, 'a cancelled device order still shows stage one')
  equal(deviceCancelled.cancelled, true, 'cancelled device order')
})

check('labels the four customer stages in Burmese and English', () => {
  for (const stage of ['placed', 'processing', 'shipping', 'completed']) {
    assert(/[\u1000-\u109F]/.test(lib.customerStageLabels.my[stage]), `Burmese label for ${stage}`)
    assert(lib.customerStageLabels.en[stage].length > 0, `English label for ${stage}`)
  }
  equal(lib.customerStageLabels.my.completed, 'ပြီးစီးပါပြီ', 'completed label')
  equal(lib.customerStageLabels.en.shipping, 'Out for delivery', 'shipping label')
})

check('keeps a checkout attempt through refresh and changes it when the cart changes', () => {
  const savedWindow = globalThis.window
  const values = new Map()
  globalThis.window = { localStorage: {
    getItem: (key) => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value),
    removeItem: (key) => values.delete(key),
  } }
  try {
    const one = lib.checkoutFingerprint('cart_1', [{ id: 'line_1', variantId: 'var_1', quantity: 1 }], '')
    const two = lib.checkoutFingerprint('cart_1', [{ id: 'line_1', variantId: 'var_1', quantity: 2 }], '')
    const firstKey = lib.checkoutAttemptKey(one)
    equal(lib.checkoutAttemptKey(one), firstKey, 'same cart after reload')
    assert(lib.checkoutAttemptKey(two) !== firstKey, 'changed cart starts a new attempt')
    lib.clearCheckoutAttempt()
    assert(!values.has('maxx.checkout.attempt'), 'successful order clears attempt')
  } finally {
    globalThis.window = savedWindow
  }
})

check('only links an http(s) consignment receipt', () => {
  equal(
    lib.receiptUrl({ consignment_receipt_image_url: 'https://cdn.example/r.jpg' }),
    'https://cdn.example/r.jpg',
    'https receipt',
  )
  equal(lib.receiptUrl({ consignment_receipt_image_url: 'javascript:alert(1)' }), null, 'javascript blocked')
  equal(lib.receiptUrl(null), null, 'missing receipt')
  equal(
    lib.dispatchRows({ bus_gate: 'Aung Mingalar', waybill_number: ' ' }).map((row) => row.key),
    ['bus_gate'],
    'empty values are skipped',
  )
})

check('keeps the same tax breakdown before and after a voucher quote', () => {
  const base = {
    baseSubtotal: 218095, tax: 10905, shipping: 0,
    baseDiscount: 0, baseTotal: 229000,
  }
  equal(
    lib.deriveCartPricing({ ...base, displayDiscount: 0, displayTotal: 229000 }),
    { showTax: true, itemAmount: 218095 },
    'cart before voucher',
  )
  equal(
    lib.deriveCartPricing({ ...base, displayDiscount: 50000, displayTotal: 179000 }),
    { showTax: true, itemAmount: 218095 },
    'cart after voucher',
  )
  equal(
    lib.deriveCartPricing({ ...base, displayDiscount: 50000, displayTotal: 178000 }),
    { showTax: false, itemAmount: 228000 },
    'unreconciled quote does not show a misleading tax split',
  )
})

console.log(failures === 0 ? 'ALL LOGIC TESTS PASSED' : `${failures} LOGIC TEST(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
