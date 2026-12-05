/**
 * Reads (or creates) the publishable API key of the deployed Medusa backend.
 *
 * Useful when the Admin UI shows `undefined` in the token column or the copy
 * button copies nothing — this asks the Admin API directly.
 *
 * Usage:
 *   npm run admin:keys
 *   npm run admin:keys -- --email you@example.com --password 'secret'
 *   npm run admin:keys -- --email ... --password ... --create "MAX-X Storefront"
 *   npm run admin:keys -- --json          # machine readable output
 *
 * Credentials can also come from .env / the environment:
 *   MEDUSA_ADMIN_EMAIL, MEDUSA_ADMIN_PASSWORD
 */
import fs from 'node:fs'

const readEnv = () => {
  const env = {}
  for (const file of ['.env', '.secrets']) {
    if (!fs.existsSync(file)) continue
    for (const line of fs.readFileSync(file, 'utf8').split(/\r?\n/)) {
      const match = /^\s*([A-Z0-9_]+)\s*=\s*(.*)\s*$/.exec(line)
      if (!match || line.trim().startsWith('#')) continue
      env[match[1]] = match[2].replace(/^["']|["']$/g, '').trim()
    }
  }
  return env
}

const env = { ...readEnv(), ...process.env }
const baseUrl = (env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')

const args = process.argv.slice(2)
const flag = (name) => {
  const index = args.indexOf(`--${name}`)
  return index === -1 ? null : args[index + 1] ?? ''
}
const hasFlag = (name) => args.includes(`--${name}`)

const email = flag('email') || env.MEDUSA_ADMIN_EMAIL
const password = flag('password') || env.MEDUSA_ADMIN_PASSWORD
const createTitle = flag('create')
const asJson = hasFlag('json')

if (hasFlag('help') || (!email && !password && !asJson)) {
  console.log(`Usage:
  npm run admin:keys -- --email <admin email> --password <password> [--create "<title>"] [--json]

  --email/--password   Medusa admin credentials (or MEDUSA_ADMIN_EMAIL / MEDUSA_ADMIN_PASSWORD)
  --create "<title>"   create a new publishable key instead of only listing
  --link-channel "<name or id>"  link the key to a sales channel (needed for /store/products)
  --json               print JSON (safe for scripts)
`)
  process.exit(email || password ? 0 : 1)
}

const fail = (message, detail) => {
  console.error(`ERROR ${message}`)
  if (detail) console.error(detail)
  process.exit(1)
}

const request = async (path, { method = 'GET', token, body } = {}) => {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body ? { 'Content-Type': 'application/json' } : {}),
      ...(token ? { authorization: `Bearer ${token}` } : {}),
    },
    body: body ? JSON.stringify(body) : undefined,
  })
  const text = await response.text()
  let payload = null
  try {
    payload = text ? JSON.parse(text) : null
  } catch {
    payload = text
  }
  return { status: response.status, payload }
}

console.log(`Backend: ${baseUrl}`)

// 1. Admin session token (Medusa v2: /auth/user/emailpass returns { token }).
const login = await request('/auth/user/emailpass', {
  method: 'POST',
  body: { email, password },
})

if (login.status !== 200 || !login.payload?.token) {
  fail(
    `admin login failed (${login.status})`,
    typeof login.payload === 'string' ? login.payload : JSON.stringify(login.payload, null, 2),
  )
}

const token = login.payload.token
console.log('PASS admin login\n')

if (createTitle) {
  const created = await request('/admin/api-keys', {
    method: 'POST',
    token,
    body: { title: createTitle, type: 'publishable' },
  })
  if (created.status !== 200 && created.status !== 201) {
    fail(
      `could not create a publishable key (${created.status})`,
      JSON.stringify(created.payload, null, 2),
    )
  }
  const key = created.payload?.api_key
  console.log(`PASS created publishable key "${key?.title ?? createTitle}"\n`)
}

// 2. List every publishable key with its token.
//    Medusa's admin route is /admin/api-keys (type: "publishable" | "secret");
//    /admin/publishable-api-keys returns 404, which is why some Admin builds
//    render "undefined" in the token column.
const list = await request('/admin/api-keys?limit=100', { token })
if (list.status !== 200) {
  fail(`could not read API keys (${list.status})`, JSON.stringify(list.payload, null, 2))
}

const keys = (list.payload?.api_keys ?? []).filter((key) => key.type !== 'secret')
if (!keys.length) {
  console.log('No publishable key exists on this backend.')
  console.log('Create one with:')
  console.log('  npm run admin:keys -- --email <email> --password <password> --create "MAX-X Storefront"')
  process.exit(1)
}


const rows = keys.map((key) => ({
  id: key.id,
  title: key.title,
  token: key.token ?? null,
  revoked_at: key.revoked_at ?? null,
  sales_channels: (key.sales_channels ?? []).map((channel) => channel.name),
}))

if (asJson) {
  console.log(JSON.stringify(rows, null, 2))
  process.exit(rows.some((row) => row.token) ? 0 : 1)
}

for (const row of rows) {
  if (!row.token) {
    console.log(`WARN "${row.title}" has no token (this is why the Admin UI shows "undefined").`)
    continue
  }
  console.log(`title:  ${row.title}`)
  console.log(`token:  ${row.token}`)
  console.log(`id:     ${row.id}`)
  console.log(`sales:  ${row.sales_channels.join(', ') || '(none linked)'}`)
  if (row.revoked_at) console.log('state:  REVOKED — do not use')
  console.log('')
}

const usable = rows.find((row) => row.token && !row.revoked_at)
if (!usable) {
  fail(
    'no usable publishable key',
    'Create a fresh one: npm run admin:keys -- --email <email> --password <password> --create "MAX-X Storefront"',
  )
}

// A publishable key without a sales channel cannot read products:
// /store/products -> 400 "Publishable key needs to have a sales channel configured".
if (!usable.sales_channels.length) {
  const channelsRes = await request('/admin/sales-channels?limit=50', { token })
  const channels = channelsRes.payload?.sales_channels ?? []
  const wanted = flag('link-channel')
  const matched = wanted
    ? channels.filter(
        (channel) =>
          channel.id === wanted || channel.name.toLowerCase().includes(wanted.toLowerCase()),
      )
    : channels

  if (!channels.length) {
    console.log('WARN no sales channel exists on this backend; create one in Admin -> Settings.')
    console.log('     Without it /store/products returns nothing.\n')
  } else if (matched.length !== 1) {
    console.log('WARN the key is not linked to a sales channel (products will stay empty).')
    for (const channel of channels) console.log(`     - ${channel.name}  (${channel.id})`)
    console.log('     Link one with:  --link-channel "<name or id>"\n')
  } else {
    const linked = await request(`/admin/api-keys/${usable.id}/sales-channels`, {
      method: 'POST',
      token,
      body: { add: [matched[0].id] },
    })
    if (linked.status !== 200 && linked.status !== 201) {
      console.log('WARN could not link the sales channel:', JSON.stringify(linked.payload))
      console.log(`     Link it in Admin -> Settings -> API keys -> sales channels (${matched[0].name}).\n`)
    } else {
      console.log(`PASS linked sales channel "${matched[0].name}" to the key\n`)
      usable.sales_channels.push(matched[0].name)
    }
  }
}

console.log('Paste this line into .env and into the Netlify environment variables:')
console.log(`VITE_MEDUSA_PUBLISHABLE_KEY=${usable.token}`)

