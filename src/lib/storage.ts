/**
 * Storage helpers.
 *
 * Only non-sensitive values are allowed here. Authentication uses a server
 * cookie; order snapshots and checkout contact details stay in memory.
 */

export const STORAGE_KEYS = {
  language: 'maxx.language',
  cartId: 'maxx.cart.id',
  wishlist: 'maxx.wishlist',
  orders: 'maxx.orders',
  checkoutProfile: 'maxx.checkout.profile',
  checkoutAttempt: 'maxx.checkout.attempt',
  voucher: 'maxx.voucher',
  motorcycle: 'maxx.motorcycle',
} as const

export function readJson<T>(key: string, fallback: T): T {
  try {
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback
    return JSON.parse(raw) as T
  } catch {
    return fallback
  }
}

export function writeJson(key: string, value: unknown): void {
  try {
    window.localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // Private browsing can block storage; the session keeps working in memory.
  }
}

export function readText(key: string, fallback = ''): string {
  try {
    return window.localStorage.getItem(key) ?? fallback
  } catch {
    return fallback
  }
}

export function writeText(key: string, value: string): void {
  try {
    if (value) window.localStorage.setItem(key, value)
    else window.localStorage.removeItem(key)
  } catch {
    // Ignore blocked storage.
  }
}

export function removeKey(key: string): void {
  try {
    window.localStorage.removeItem(key)
  } catch {
    // Ignore blocked storage.
  }
}
