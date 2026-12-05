/**
 * Render smoke test.
 *
 * Bundles the real App with esbuild and renders every route through
 * `react-dom/server` against stubbed browser globals. Effects do not run in SSR,
 * so this checks the render path (JSX, contexts, i18n, routing) for crashes —
 * it is not a replacement for a browser run.
 *
 * Run: node scripts/smoke-render.mjs
 */
import { build } from 'esbuild'
import path from 'node:path'
import { createRequire } from 'node:module'

const store = new Map()
const memoryStorage = {
  getItem: (key) => (store.has(key) ? store.get(key) : null),
  setItem: (key, value) => store.set(key, String(value)),
  removeItem: (key) => store.delete(key),
  clear: () => store.clear(),
}

const events = new Set()

globalThis.window = {
  localStorage: memoryStorage,
  location: { pathname: '/', search: '', hash: '', origin: 'http://localhost' },
  history: { pushState() {}, replaceState() {} },
  addEventListener(type, handler) {
    events.add(`${type}:${handler?.name ?? 'handler'}`)
  },
  removeEventListener() {},
  dispatchEvent() {
    return true
  },
  scrollTo() {},
  setTimeout,
  clearTimeout,
  setInterval,
  clearInterval,
}

globalThis.document = {
  documentElement: { lang: '' },
  title: '',
  getElementById: () => null,
  querySelector: () => null,
}

Object.defineProperty(globalThis, 'navigator', {
  value: { clipboard: { writeText: async () => {} } },
  configurable: true,
  writable: true,
})

const outfile = path.resolve('scripts/.tmp/ssr-entry.cjs')

await build({
  entryPoints: [path.resolve('scripts/ssr-entry.tsx')],
  bundle: true,
  outfile,
  platform: 'node',
  format: 'cjs',
  jsx: 'automatic',
  loader: { '.css': 'empty' },
  logLevel: 'silent',
  external: ['react', 'react-dom', 'react-dom/server', 'react/jsx-runtime', 'react-dom/client'],
  define: {
    'import.meta.env': JSON.stringify({
      VITE_MEDUSA_BACKEND_URL: 'http://localhost:9000',
      VITE_MEDUSA_PUBLISHABLE_KEY: 'pk_smoke_test',
      VITE_SUPPORT_PHONE: '+959974880709',
    }),
  },
})

const { render } = createRequire(import.meta.url)(outfile)

const routes = [
  '/',
  '/products',
  '/product/smoke-product',
  '/orders',
  '/orders/MAXX-000000-AAAAAA',
  '/track',
  '/about',
  '/contact',
  '/faq',
  '/policies/delivery',
  '/policies/return-refund',
  '/wishlist',
  '/finder',
]
let failures = 0

for (const route of routes) {
  window.location.pathname = route
  try {
    const html = render()
    const hasShell = html.includes('MAX-X') && html.includes('site-header')
    const hasFooter = html.includes('site-footer')
    const hasBurmese = /[\u1000-\u109F]/.test(html)
    // The hotline must always be reachable: E.164 tel: link + the display string.
    const hasPhone = html.includes('tel:+959974880709') && html.includes('၀၉-၉၇၄ ၈၈၀ ၇၀၉')
    const ok = hasShell && hasFooter && hasBurmese && hasPhone && html.length > 2000
    if (!ok) failures += 1
    console.log(`${ok ? 'PASS' : 'FAIL'} ${route} — ${html.length} bytes${hasPhone ? '' : ' (hotline missing)'}`)
  } catch (error) {
    failures += 1
    console.log(`FAIL ${route} — ${error instanceof Error ? error.message : String(error)}`)
  }
}

console.log(failures === 0 ? 'ALL ROUTES RENDERED' : `${failures} ROUTE(S) FAILED`)
process.exit(failures === 0 ? 0 : 1)
