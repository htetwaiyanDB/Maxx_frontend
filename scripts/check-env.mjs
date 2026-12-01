#!/usr/bin/env node
// Verifies the VITE_* values the build depends on.
//
// Vite inlines VITE_* at BUILD time. A missing value does not fail the build: the
// app silently falls back to `http://localhost:9000` (see src/lib/maxx-api.ts), the
// bundle ships that localhost URL to every visitor, and the deployed site fails with
//   net::ERR_CONNECTION_REFUSED  (or ERR_CONNECTION_CLOSED) on /store/regions
// while every Netlify asset still loads fine. Running this before `vite build`
// turns that silent failure into a red build log that names the missing variable.
//
// Local runs only warn; on Netlify (NETLIFY=true) a problem fails the build.

import { existsSync, readFileSync } from 'node:fs'

const onNetlify = Boolean(process.env.NETLIFY || process.env.CONTEXT)

// Locally the values live in .env, which Vite reads but plain Node does not.
// On Netlify they come from the build environment (the file is gitignored).
if (!onNetlify && existsSync('.env')) {
  for (const line of readFileSync('.env', 'utf8').split(/\r?\n/)) {
    const match = /^\s*([A-Za-z_][A-Za-z0-9_]*)\s*=\s*(.*?)\s*$/.exec(line)
    if (!match) continue
    const value = match[2].replace(/^(['"])(.*)\1$/, '$2')
    if (!(match[1] in process.env)) process.env[match[1]] = value
  }
}

const backendUrl = (process.env.VITE_MEDUSA_BACKEND_URL ?? '').trim()
const publishableKey = (process.env.VITE_MEDUSA_PUBLISHABLE_KEY ?? '').trim()
const supportPhone = (process.env.VITE_SUPPORT_PHONE ?? '').trim()

function mask(value) {
  if (!value) return '(missing)'
  return value.length <= 12 ? value : `${value.slice(0, 8)}…${value.slice(-4)}`
}

console.log('')
console.log(`Environment check (${onNetlify ? 'Netlify build' : 'local build'})`)
console.log(`  VITE_MEDUSA_BACKEND_URL      ${backendUrl || '(missing)'}`)
console.log(`  VITE_MEDUSA_PUBLISHABLE_KEY  ${mask(publishableKey)}`)
console.log(`  VITE_SUPPORT_PHONE           ${supportPhone || '(missing)'}`)

const problems = []

if (!backendUrl) {
  problems.push('VITE_MEDUSA_BACKEND_URL is not set — the app would call http://localhost:9000.')
} else if (!/^https?:\/\//.test(backendUrl)) {
  problems.push(`VITE_MEDUSA_BACKEND_URL must start with http:// or https:// (got "${backendUrl}").`)
} else if (onNetlify && /localhost|127\.0\.0\.1/.test(backendUrl)) {
  problems.push(`VITE_MEDUSA_BACKEND_URL points at ${backendUrl}, which is unreachable from a browser.`)
}

if (!publishableKey) {
  problems.push('VITE_MEDUSA_PUBLISHABLE_KEY is not set — every /store request returns 400.')
} else if (publishableKey === 'pk_...' || publishableKey === 'undefined') {
  problems.push('VITE_MEDUSA_PUBLISHABLE_KEY is still the placeholder value.')
} else if (!publishableKey.startsWith('pk_')) {
  problems.push('VITE_MEDUSA_PUBLISHABLE_KEY does not start with "pk_" (secret keys start with "sk_").')
}

if (!supportPhone) {
  problems.push('VITE_SUPPORT_PHONE is not set — the Viber/Call buttons render an empty link.')
}

if (!problems.length) {
  console.log('\nPASS all build-time variables are usable\n')
  process.exit(0)
}

console.log('')
for (const problem of problems) console.log(`WARN ${problem}`)
console.log('')
console.log('Set them in Netlify -> Project configuration -> Environment variables,')
console.log('or in netlify.toml [build.environment], then deploy again with')
console.log('  Deploys -> Trigger deploy -> "Clear cache and deploy site".')
console.log('')

if (onNetlify) {
  console.error('FAIL refusing to build a bundle without a usable backend configuration.')
  process.exit(1)
}

console.log('(local build: continuing anyway)\n')
