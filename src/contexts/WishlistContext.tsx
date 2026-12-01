import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import { STORAGE_KEYS, readJson, writeJson } from '../lib/storage'

type WishlistContextValue = {
  ids: string[]
  has: (productId: string) => boolean
  toggle: (productId: string) => boolean
  remove: (productId: string) => void
  count: number
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

/**
 * Device-local wishlist. The backend has no wishlist model/route yet
 * (API_INTEGRATION_GAP_REPORT.md GAP-8), so this is deliberately not presented
 * as an account feature.
 */
export function WishlistProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[]>(() => {
    const stored = readJson<string[]>(STORAGE_KEYS.wishlist, [])
    return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []
  })

  const persist = useCallback((next: string[]) => {
    setIds(next)
    writeJson(STORAGE_KEYS.wishlist, next)
  }, [])

  const value = useMemo<WishlistContextValue>(
    () => ({
      ids,
      count: ids.length,
      has: (productId) => ids.includes(productId),
      toggle: (productId) => {
        const exists = ids.includes(productId)
        persist(exists ? ids.filter((id) => id !== productId) : [productId, ...ids])
        return !exists
      },
      remove: (productId) => persist(ids.filter((id) => id !== productId)),
    }),
    [ids, persist],
  )

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext)
  if (!context) throw new Error('useWishlist must be used inside WishlistProvider')
  return context
}
