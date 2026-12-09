/**
 * Minimal pathname router.
 *
 * The project already served `/products` from `window.location.pathname`, so the
 * same scheme is kept (no new dependency): `/`, `/products`, `/product/:id`,
 * `/finder`, `/orders`, `/orders/:id`, `/wishlist`, `/track`, `/about`,
 * `/contact`, `/faq`, `/policies/delivery`, `/policies/return-refund`.
 */

import type { InfoPageId } from '../content/infoPages'

export type Route =
  | { name: 'home' }
  | { name: 'catalog' }
  | { name: 'product'; id: string }
  | { name: 'finder' }
  | { name: 'orders'; id: string | null }
  | { name: 'wishlist' }
  | { name: 'track' }
  | { name: 'info'; page: InfoPageId }

const ROUTE_EVENT = 'maxx:navigate'

const decodePathSegment = (value: string): string => {
  try {
    return decodeURIComponent(value)
  } catch {
    return value
  }
}

/** Short paths the old utility bar linked to, plus the policy URLs. */
const INFO_ROUTES: Record<string, InfoPageId> = {
  about: 'about',
  contact: 'contact',
  faq: 'faq',
  faqs: 'faq',
  help: 'faq',
}

export function parseRoute(pathname: string): Route {
  const segments = pathname.replace(/\/+$/, '').split('/').filter(Boolean)
  const [first, second] = segments
  if (!first) return { name: 'home' }
  if (first === 'products') return { name: 'catalog' }
  if (first === 'product' && second) return { name: 'product', id: decodePathSegment(second) }
  if (first === 'finder') return { name: 'finder' }
  if (first === 'orders') return { name: 'orders', id: second ? decodePathSegment(second) : null }
  if (first === 'wishlist') return { name: 'wishlist' }
  if (first === 'track' || first === 'track-order') return { name: 'track' }
  if (first === 'policies') {
    if (second === 'delivery') return { name: 'info', page: 'delivery-policy' }
    if (second === 'return-refund' || second === 'returns' || second === 'refund') {
      return { name: 'info', page: 'return-refund-policy' }
    }
  }
  if (INFO_ROUTES[first]) return { name: 'info', page: INFO_ROUTES[first] }
  return { name: 'home' }
}

export function navigate(to: string, options: { replace?: boolean; keepScroll?: boolean } = {}): void {
  const target = new URL(to, window.location.origin)
  const next = `${target.pathname}${target.search}${target.hash}`
  const current = `${window.location.pathname}${window.location.search}${window.location.hash}`
  if (next === current) return
  if (options.replace) window.history.replaceState({}, '', next)
  else window.history.pushState({}, '', next)
  window.dispatchEvent(new Event(ROUTE_EVENT))
  if (!options.keepScroll && !target.hash) window.scrollTo({ top: 0 })
}

/** Same-tab navigation for anchors, keeping middle-click/ctrl-click behaviour. */
export function interceptNavigation(event: { defaultPrevented: boolean; button?: number; metaKey?: boolean; ctrlKey?: boolean }): boolean {
  if (event.defaultPrevented) return false
  if (typeof event.button === 'number' && event.button !== 0) return false
  return !event.metaKey && !event.ctrlKey
}

export type LocationSnapshot = { pathname: string; search: string; hash: string }

export function currentLocation(): LocationSnapshot {
  return { pathname: window.location.pathname, search: window.location.search, hash: window.location.hash }
}

export function subscribeToRoute(handler: () => void): () => void {
  window.addEventListener('popstate', handler)
  window.addEventListener(ROUTE_EVENT, handler)
  return () => {
    window.removeEventListener('popstate', handler)
    window.removeEventListener(ROUTE_EVENT, handler)
  }
}
