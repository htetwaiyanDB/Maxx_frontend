/**
 * Live connectivity check against the Medusa backend configured in `.env`.
 *
 * Verifies the same calls the storefront makes on first paint:
 *   /health, /store/regions, /store/product-categories, /store/products
 * and probes the optional MaxX custom routes.
 *
 * Run: npm run check:api
 */
import fs from 'node:fs'

const readEnv = () => {
  const env = {}
  if (!fs.existsSync('.env')) return env
  for (const line of fs.readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
    if (!match || line.trim().startsWith('#')) continue
    env[match[1]] = match[2].replace(/^["']|["']$/g, '').trim()
  }
  return env
}

const env = { ...readEnv(), ...process.env }
const baseUrl = (env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')
const key = env.VITE_MEDUSA_PUBLISHABLE_KEY || ''

let failures = 0
const fail = (message) => {
  failures += 1
  console.log(`FAIL ${message}`)
}
const pass = (message) => console.log(`PASS ${message}`)

const call = async (path, { withKey = true } = {}) => {
  const headers = withKey && key ? { 'x-publishable-api-key': key } : {}
  const response = await fetch(`${baseUrl}${path}`, { headers })
  const text = await response.text()
  let body = null
  try {
    body = text ? JSON.parse(text) : null
  } catch {
    body = text.slice(0, 200)
  }
  return { status: response.status, body, cors: response.headers.get('access-control-allow-origin') }
}

console.log(`Backend:  ${baseUrl}`)
console.log(`Key:      ${key ? `${key.slice(0, 8)}…${key.slice(-4)}` : '(missing)'}`)
console.log('')

if (!key || key === 'pk_replace_me' || key === 'pk_...') {
  fail('VITE_MEDUSA_PUBLISHABLE_KEY is missing or still a placeholder (.env).')
} else if ({ undefined: 1, null: 1, nan: 1 }[key.toLowerCase()] || key.includes('undefined')) {
  fail(`VITE_MEDUSA_PUBLISHABLE_KEY looks like clipboard junk ("${key}").`)
  console.log('     The Admin UI can show "undefined" in the token column; read the real token with:')
  console.log('     npm run admin:keys -- --email <admin email> --password <password>')
} else if (!key.startsWith('pk_')) {
  fail(`VITE_MEDUSA_PUBLISHABLE_KEY should start with "pk_" (got "${key.slice(0, 8)}…").`)
}

try {
  const health = await fetch(`${baseUrl}/health`)
  health.ok ? pass(`/health ${health.status}`) : fail(`/health ${health.status}`)
} catch (error) {
  fail(`/health unreachable — ${error.message}`)
}

let regionId = null
try {
  const regions = await call('/store/regions')
  if (regions.status === 200 && regions.body?.regions?.length) {
    regionId = regions.body.regions[0].id
    pass(`/store/regions ${regions.status} (region: ${regions.body.regions[0].name ?? regionId})`)
  } else if (regions.status === 200) {
    fail('/store/regions returned no region — create one in Admin -> Settings -> Regions.')
  } else {
    fail(`/store/regions ${regions.status} — ${regions.body?.message ?? regions.body?.code ?? 'unknown'}`)
  }
} catch (error) {
  fail(`/store/regions unreachable — ${error.message}`)
}

try {
  const categories = await call('/store/product-categories?limit=1')
  categories.status === 200
    ? pass(`/store/product-categories ${categories.status}`)
    : fail(`/store/product-categories ${categories.status} — ${categories.body?.message ?? ''}`)
} catch (error) {
  fail(`/store/product-categories unreachable — ${error.message}`)
}

if (regionId) {
  try {
    const query = `/store/products?limit=1&region_id=${regionId}&fields=*variants.calculated_price`
    const products = await call(query)
    products.status === 200
      ? pass(`/store/products ${products.status} (count: ${products.body?.count ?? 0})`)
      : fail(`/store/products ${products.status} — ${products.body?.message ?? ''}`)
    if (products.status === 200 && (products.body?.count ?? 0) === 0) {
      console.log('WARN no products are published for that region/sales channel — the catalog will look empty.')
    }
  } catch (error) {
    fail(`/store/products unreachable — ${error.message}`)
  }
}

// Optional: the custom MaxX routes. A 404 here means the backend needs
// BACKEND_CHANGES_REQUIRED.md deployed; the rest of the storefront still works.
for (const path of ['/store/maxx/brands', '/store/maxx/compatibility']) {
  try {
    const probe = await call(path)
    if (probe.status === 200) pass(`${path} ${probe.status}`)
    else if (probe.status === 404) console.log(`WARN ${path} 404 — custom MaxX route not deployed yet.`)
    else console.log(`WARN ${path} ${probe.status} — ${probe.body?.message ?? probe.body?.code ?? ''}`)
  } catch (error) {
    console.log(`WARN ${path} unreachable — ${error.message}`)
  }
}

// CORS: the browser only sees a response when the backend echoes the origin.
// Keep this list in sync with STORE_CORS on the Medusa server.
const origins = (env.CHECK_ORIGINS || 'http://localhost:5173,https://motorcycledemo.netlify.app')
  .split(',')
  .map((origin) => origin.trim())
  .filter(Boolean)

for (const origin of origins) {
  try {
    const response = await fetch(`${baseUrl}/store/regions`, {
      method: 'OPTIONS',
      headers: {
        Origin: origin,
        'Access-Control-Request-Method': 'GET',
        'Access-Control-Request-Headers': 'x-publishable-api-key',
      },
    })
    const allowed = response.headers.get('access-control-allow-origin')
    if (allowed) pass(`CORS ${origin} — allowed`)
    else console.log(`WARN CORS ${origin} — not allowed; add it to STORE_CORS on the backend.`)
  } catch (error) {
    console.log(`WARN CORS ${origin} — check failed (${error.message})`)
  }
}

console.log('')
console.log(failures ? `${failures} CHECK(S) FAILED` : 'ALL API CHECKS PASSED')
process.exit(failures ? 1 : 0)
