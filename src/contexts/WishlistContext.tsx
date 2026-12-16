import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { getMyWishlist, removeWishlistProduct, saveWishlistProduct } from '../lib/maxx-api'
import { STORAGE_KEYS, readJson, writeJson } from '../lib/storage'
import { useAuth } from './AuthContext'

type WishlistContextValue = {
  ids: string[]
  has: (productId: string) => boolean
  toggle: (productId: string) => boolean
  remove: (productId: string) => void
  count: number
}

const WishlistContext = createContext<WishlistContextValue | null>(null)

function guestIds(): string[] {
  const stored = readJson<string[]>(STORAGE_KEYS.wishlist, [])
  return Array.isArray(stored) ? stored.filter((id) => typeof id === 'string') : []
}

export function WishlistProvider({ children }: { children: ReactNode }) {
  const { token, customer } = useAuth()
  const [ids, setIds] = useState<string[]>(guestIds)
  const changeVersion = useRef(0)
  const pendingChoices = useRef(new Map<string, boolean>())

  useEffect(() => {
    if (!token || !customer) {
      changeVersion.current += 1
      pendingChoices.current.clear()
      setIds(guestIds())
      return
    }
    let cancelled = false
    const startedAtVersion = changeVersion.current
    const sync = async () => {
      const guest = guestIds()
      for (const productId of guest) await saveWishlistProduct(productId, token)
      const remote: string[] = []
      for (let offset = 0; ; offset += 100) {
        const page = await getMyWishlist(token, offset)
        remote.push(...page.product_ids)
        if (offset + page.product_ids.length >= page.count || page.product_ids.length === 0) break
      }
      if (cancelled) return
      const choices = pendingChoices.current
      setIds(startedAtVersion === changeVersion.current
        ? [...new Set(remote)]
        : [...new Set([...remote.filter((id) => choices.get(id) !== false), ...[...choices].filter(([, adding]) => adding).map(([id]) => id)])])
      writeJson(STORAGE_KEYS.wishlist, [])
    }
    void sync().catch(() => {
      if (!cancelled && startedAtVersion === changeVersion.current) setIds(guestIds())
    })
    return () => { cancelled = true }
  }, [token, customer?.id])

  const persist = useCallback((next: string[], productId: string, adding: boolean) => {
    changeVersion.current += 1
    pendingChoices.current.set(productId, adding)
    setIds(next)
    if (!token || !customer) {
      writeJson(STORAGE_KEYS.wishlist, next)
      return
    }
    const request = adding ? saveWishlistProduct(productId, token) : removeWishlistProduct(productId, token)
    void request.catch(() => {
      if (pendingChoices.current.get(productId) !== adding) return
      pendingChoices.current.delete(productId)
      setIds((current) => adding
        ? current.filter((id) => id !== productId)
        : current.includes(productId) ? current : [productId, ...current])
    })
  }, [ids, token, customer])

  const value = useMemo<WishlistContextValue>(() => ({
    ids,
    count: ids.length,
    has: (productId) => ids.includes(productId),
    toggle: (productId) => {
      const adding = !ids.includes(productId)
      persist(adding ? [productId, ...ids] : ids.filter((id) => id !== productId), productId, adding)
      return adding
    },
    remove: (productId) => persist(ids.filter((id) => id !== productId), productId, false),
  }), [ids, persist])

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>
}

export function useWishlist(): WishlistContextValue {
  const context = useContext(WishlistContext)
  if (!context) throw new Error('useWishlist must be used inside WishlistProvider')
  return context
}
