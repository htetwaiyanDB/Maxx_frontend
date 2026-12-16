import { build } from 'esbuild'
import path from 'node:path'
import { createRequire } from 'node:module'

const outfile = path.resolve('scripts/.tmp/catalog-flow.cjs')
await build({
  entryPoints: [path.resolve('src/lib/maxx-api.ts'), path.resolve('src/lib/maxx-catalog-view.ts')],
  bundle: true, outdir: path.dirname(outfile), entryNames: '[name]-flow',
  platform: 'node', format: 'cjs', outExtension: { '.js': '.cjs' }, logLevel: 'silent',
  define: { 'import.meta.env': JSON.stringify({ VITE_MEDUSA_BACKEND_URL: 'https://api.example.test', VITE_MEDUSA_PUBLISHABLE_KEY: 'pk_catalog_test', VITE_MEDUSA_SALES_CHANNEL_ID: 'sc_test' }) },
})
const require = createRequire(import.meta.url)
const api = require(path.resolve('scripts/.tmp/maxx-api-flow.cjs'))
const view = require(path.resolve('scripts/.tmp/maxx-catalog-view-flow.cjs'))
const calls = []
globalThis.fetch = async (url, init) => {
  calls.push({ url: new URL(url), headers: init.headers })
  return { ok: true, json: async () => calls.length === 1
    ? { categories: [], product_brands: [], motorcycle_brands: [] }
    : { products: [], count: 45, limit: 20, offset: 20 } }
}

const options = await api.getMaxxCatalogOptions()
if (!Array.isArray(options.motorcycle_brands)) throw new Error('Catalog options were not read')
const result = await api.getMaxxCatalog({ q: 'Wave', motorcycle_model: 'model_wave', discounted: 'true', sort: 'popular', limit: '20', offset: '20' })
if (result.count !== 45) throw new Error('Server count was lost')
for (const call of calls) {
  if (call.headers['x-publishable-api-key'] !== 'pk_catalog_test') throw new Error('Publishable key missing')
  if (call.url.searchParams.get('sales_channel_id') !== 'sc_test') throw new Error('Sales channel missing')
}
const params = calls[1].url.searchParams
for (const [key, value] of Object.entries({ q: 'Wave', motorcycle_model: 'model_wave', discounted: 'true', sort: 'popular', limit: '20', offset: '20' })) {
  if (params.get(key) !== value) throw new Error(`${key} was not forwarded`)
}
const product = view.mapMaxxCatalogProduct({
  id: 'prod_1', title: 'Helmet', product_brand: 'MaxX', min_price_mmk: 40000,
  is_discounted: false, in_stock: false, compatibility: { type: 'matched', is_guaranteed: false },
  variants: [{ id: 'var_1', title: 'Default', calculated_price: { calculated_amount: 40000 } }],
})
if (product.brand !== 'MaxX' || product.inStock !== false || product.compatibility?.is_guaranteed !== false) {
  throw new Error('Backend catalog fields were not preserved in the storefront view')
}
const priceCalls = []
globalThis.fetch = async (url) => {
  const parsed = new URL(url)
  priceCalls.push(parsed)
  if (parsed.pathname === '/store/maxx/catalog') return { ok: true, json: async () => ({
    products: [{ id: 'prod_price', title: 'Helmet', min_price_mmk: null, variants: [{ id: 'var_price' }] }],
    count: 1, limit: 20, offset: 0,
  }) }
  if (parsed.pathname === '/store/regions') return { ok: true, json: async () => ({ regions: [{ id: 'reg_mmk', currency_code: 'mmk' }] }) }
  if (parsed.pathname === '/store/products') return { ok: true, json: async () => ({ products: [{
    id: 'prod_price', variants: [{ id: 'var_price', calculated_price: { calculated_amount: 119000 } }],
  }] }) }
  throw new Error(`Unexpected path: ${parsed.pathname}`)
}
const pricedCatalog = await api.getMaxxCatalog({ limit: '20' })
if (pricedCatalog.products[0].min_price_mmk !== 119000 || pricedCatalog.products[0].variants[0].calculated_price.calculated_amount !== 119000) {
  throw new Error('Missing catalog price was not filled from the MMK product response')
}
if (priceCalls[2].searchParams.get('region_id') !== 'reg_mmk' || priceCalls[2].searchParams.get('id[]') !== 'prod_price') {
  throw new Error('Price lookup did not use the MMK region and product ID')
}
console.log('PASS catalog options and results send key, channel, and filters')
console.log('PASS catalog result count and compatibility survive mapping')
console.log('PASS missing catalog prices are filled in one MMK product batch')
