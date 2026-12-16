import { STORAGE_KEYS, readJson, removeKey, writeJson } from './storage'

type CheckoutAttempt = { fingerprint: string; key: string }

export function checkoutFingerprint(cartId: string, lines: { id: string; variantId: string | null; quantity: number }[], voucherCode: string): string {
  return JSON.stringify({
    cartId,
    lines: lines.map(({ id, variantId, quantity }) => [id, variantId, quantity]).sort(([a], [b]) => String(a).localeCompare(String(b))),
    voucherCode: voucherCode.trim().toUpperCase(),
  })
}

export function checkoutAttemptKey(fingerprint: string): string {
  const saved = readJson<CheckoutAttempt | null>(STORAGE_KEYS.checkoutAttempt, null)
  if (saved?.fingerprint === fingerprint && typeof saved.key === 'string' && /^maxx-[a-zA-Z0-9-]+$/.test(saved.key)) {
    return saved.key
  }
  const key = `maxx-${Date.now().toString(36)}-${crypto.randomUUID()}`
  writeJson(STORAGE_KEYS.checkoutAttempt, { fingerprint, key })
  return key
}

export function clearCheckoutAttempt(): void {
  removeKey(STORAGE_KEYS.checkoutAttempt)
}
