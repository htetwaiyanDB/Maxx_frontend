import fs from 'node:fs'
import path from 'node:path'
import { createRequire } from 'node:module'
import { build } from 'esbuild'

const env = Object.fromEntries(fs.readFileSync('.env', 'utf8').split(/\r?\n/)
  .filter((line) => /^[A-Z0-9_]+=/.test(line))
  .map((line) => { const index = line.indexOf('='); return [line.slice(0, index), line.slice(index + 1).replace(/^['"]|['"]$/g, '')] }))
const base = env.VITE_MEDUSA_BACKEND_URL?.replace(/\/$/, '')
const key = env.VITE_MEDUSA_PUBLISHABLE_KEY || env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY
const channel = env.VITE_MEDUSA_SALES_CHANNEL_ID
if (!base || !key) throw new Error('Backend URL or publishable key is missing')
for (const route of ['/store/maxx/catalog/options', '/store/maxx/catalog?limit=1', '/store/product-categories?limit=1', '/store/products?limit=1', '/store/maxx/brands', '/store/maxx/motorcycle-models?limit=1', '/store/maxx/products-by-motorcycle?brand_id=invalid&brand=invalid']) {
  const url = new URL(`${base}${route}`)
  if (channel) url.searchParams.set('sales_channel_id', channel)
  try {
    const response = await fetch(url, { headers: { 'x-publishable-api-key': key }, signal: AbortSignal.timeout(10000) })
    const body = await response.json().catch(() => ({}))
    console.log(`${route}: HTTP ${response.status}, ${body.code || body.message || `count ${body.count ?? 'n/a'}`}`)
  } catch (error) {
    console.log(`${route}: ${error.message}`)
  }
}

const outfile = path.resolve('scripts/.tmp/live-catalog.cjs')
await build({ entryPoints: [path.resolve('src/lib/maxx-api.ts')], bundle: true, outfile,
  platform: 'node', format: 'cjs', logLevel: 'silent',
  define: { 'import.meta.env': JSON.stringify({ VITE_MEDUSA_BACKEND_URL: base, VITE_MEDUSA_PUBLISHABLE_KEY: key, VITE_MEDUSA_SALES_CHANNEL_ID: channel }) },
})
const api = createRequire(import.meta.url)(outfile)
try {
  const options = await api.getMaxxCatalogOptions()
  const catalog = await api.getMaxxCatalog({ limit: '8' })
  console.log(`Storefront catalog: ${options.categories.length} categories, ${options.motorcycle_brands.length} motorcycle brands, ${catalog.count} products`)
  const brand = options.motorcycle_brands[0]
  const model = brand?.models[0]
  if (brand) {
    const brandResults = await api.getMaxxCatalog({ motorcycle_brand: brand.id, limit: '8' })
    console.log(`Storefront motorcycle brand: ${brandResults.count} products`)
  }
  if (model) {
    const fitment = await api.getMaxxCatalog({ motorcycle_brand: brand.id, motorcycle_model: model.id, limit: '8' })
    console.log(`Storefront motorcycle selection: ${fitment.count} products`)
  }
} catch (error) {
  console.log(`Storefront fallback failed: ${error.message}`)
  process.exitCode = 1
}
