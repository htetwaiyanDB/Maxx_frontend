import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react'
import {
  addCartLineItem,
  createCart,
  deleteCartLineItem,
  getAuthToken,
  getCart,
  getStoreProductsByIds,
  quoteMaxxVoucher,
  updateCartLineItem,
  type MaxxCart,
  type MaxxVoucherQuote,
} from '../lib/maxx-api'
import { getRegion, mapStoreProduct } from '../lib/catalog'
import { describeError } from '../lib/errors'
import { STORAGE_KEYS, readText, removeKey, writeText } from '../lib/storage'
import type { CartLineView } from '../types/maxx'
import { useLanguage } from './LanguageContext'
import { useToast } from './ToastContext'

export type CartView = 'cart' | 'checkout' | 'done'

type CartContextValue = {
  cartId: string
  cart: MaxxCart | null
  lines: CartLineView[]
  itemCount: number
  subtotal: number
  discountTotal: number
  total: number
  currencyCode: string
  isLoading: boolean
  isBusy: boolean
  error: string
  voucherCode: string
  voucherStatus: 'idle' | 'checking' | 'preview' | 'valid' | 'invalid'
  voucherError: string
  voucherHint: string
  setVoucherCode: (code: string) => void
  addItem: (input: { variantId: string; quantity?: number }) => Promise<boolean>
  setQuantity: (lineId: string, quantity: number) => Promise<void>
  removeLine: (lineId: string) => Promise<void>
  refresh: () => Promise<void>
  revalidate: () => Promise<{ ok: boolean; message: string }>
  resetAfterOrder: () => void
  view: CartView
  setView: (view: CartView) => void
  isOpen: boolean
  openCart: (view?: CartView) => void
  closeCart: () => void
}

const CartContext = createContext<CartContextValue | null>(null)

type LineFacts = { sku: string | null; inventory: number | null; handle: string | null; titleMy: string | null }

const isMissingCart = (error: unknown) => (error as { status?: number } | null)?.status === 404

const token = () => getAuthToken() ?? undefined

/** Guest cart backed by Medusa; only the cart id is persisted (never a token). */
export function CartProvider({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage()
  const { notify } = useToast()
  const [cartId, setCartId] = useState<string>(() => readText(STORAGE_KEYS.cartId))
  const cartIdRef = useRef(cartId)
  const [cart, setCart] = useState<MaxxCart | null>(null)
  const [facts, setFacts] = useState<Record<string, LineFacts>>({})
  const [isLoading, setIsLoading] = useState(true)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')
  const [voucherCode, setVoucherCodeState] = useState(() => readText(STORAGE_KEYS.voucher))
  const [voucherRevision, setVoucherRevision] = useState(0)
  const [voucherResult, setVoucherResult] = useState<{
    key: string
    quote?: MaxxVoucherQuote
    error?: string
  } | null>(null)
  const [view, setView] = useState<CartView>('cart')
  const [isOpen, setIsOpen] = useState(false)
  const chain = useRef<Promise<void>>(Promise.resolve())
  const pendingOperations = useRef(0)

  const rememberCart = useCallback((id: string) => {
    cartIdRef.current = id
    setCartId(id)
    writeText(STORAGE_KEYS.cartId, id)
  }, [])

  const forgetCart = useCallback(() => {
    cartIdRef.current = ''
    setCartId('')
    setCart(null)
    removeKey(STORAGE_KEYS.cartId)
  }, [])

  /** Enrich only products that are actually in the cart. */
  const loadLineFacts = useCallback(async (currentCart: MaxxCart) => {
    try {
      const ids = [...new Set((currentCart.items ?? []).map((item) => item.product_id).filter((id): id is string => Boolean(id)))]
      if (!ids.length) return
      const products = (await getStoreProductsByIds(ids)).map(mapStoreProduct)
      const next: Record<string, LineFacts> = {}
      for (const product of products) {
        for (const variant of product.variants) {
          next[variant.id] = {
            sku: variant.sku,
            inventory: variant.inventoryQuantity,
            handle: product.handle,
            titleMy: product.titleMy,
          }
        }
      }
      setFacts(next)
    } catch {
      // Enrichment is optional: the cart still works without SKU/stock hints.
    }
  }, [])

  useEffect(() => {
    let cancelled = false

    const load = async () => {
      if (!cartIdRef.current) {
        setIsLoading(false)
        return
      }
      try {
        const fresh = await getCart(cartIdRef.current, token())
        if (cancelled) return
        if (fresh.completed_at) forgetCart()
        else { setCart(fresh); void loadLineFacts(fresh) }
        setError('')
      } catch (caught) {
        if (!cancelled) {
          if (isMissingCart(caught)) forgetCart()
          else setError(describeError(caught, language, t.genericError))
        }
      } finally {
        if (!cancelled) setIsLoading(false)
      }
    }

    void load()
    return () => {
      cancelled = true
    }
  }, [forgetCart, language, loadLineFacts, t.genericError])

  const ensureCart = useCallback(async (): Promise<string> => {
    if (cartIdRef.current) {
      try {
        const existing = await getCart(cartIdRef.current, token())
        if (!existing.completed_at) return cartIdRef.current
      } catch (caught) {
        if (isMissingCart(caught)) forgetCart()
        else throw caught
      }
    }
    const region = await getRegion()
    const created = await createCart(region.id, token())
    rememberCart(created.id)
    setCart(created)
    return created.id
  }, [forgetCart, rememberCart])

  const enqueue = useCallback((task: () => Promise<void>): Promise<void> => {
    const next = chain.current.then(task, task)
    chain.current = next.catch(() => undefined)
    return next
  }, [])

  const run = useCallback(
    async (task: () => Promise<void>): Promise<boolean> => {
      pendingOperations.current += 1
      setIsBusy(true)
      setError('')
      let succeeded = false
      try {
        await enqueue(async () => {
          try {
            await task()
            succeeded = true
          } catch (caught) {
            const message = describeError(caught, language, t.genericError)
            setError(message)
            notify(message, 'error')
          }
        })
      } finally {
        pendingOperations.current -= 1
        if (pendingOperations.current === 0) setIsBusy(false)
      }
      return succeeded
    },
    [enqueue, language, notify, t.genericError],
  )

  const addItem = useCallback(
    async (input: { variantId: string; quantity?: number }) => {
      const quantity = Math.max(1, Math.floor(input.quantity ?? 1))
      return run(async () => {
        const id = await ensureCart()
        const next = await addCartLineItem(id, input.variantId, quantity, token())
        setCart(next)
        notify(t.addedToCart)
      })
    },
    [ensureCart, notify, run, t.addedToCart],
  )

  const setQuantity = useCallback(
    async (lineId: string, quantity: number) => {
      await run(async () => {
        const id = cartIdRef.current
        if (!id) return
        if (quantity <= 0) {
          await deleteCartLineItem(id, lineId, token())
          setCart(await getCart(id, token()))
          return
        }
        const next = await updateCartLineItem(id, lineId, quantity, token())
        setCart(next)
      })
    },
    [run],
  )

  const removeLine = useCallback(
    async (lineId: string) => {
      await run(async () => {
        const id = cartIdRef.current
        if (!id) return
        await deleteCartLineItem(id, lineId, token())
        setCart(await getCart(id, token()))
      })
    },
    [run],
  )

  const refresh = useCallback(async () => {
    const id = cartIdRef.current
    if (!id) return
    try {
      setIsLoading(true)
      setError('')
      const fresh = await getCart(id, token())
      if (fresh.completed_at) forgetCart()
      else { setCart(fresh); void loadLineFacts(fresh) }
      setError('')
      setVoucherRevision((revision) => revision + 1)
    } catch (caught) {
      if (isMissingCart(caught)) forgetCart()
      else setError(describeError(caught, language, t.genericError))
    } finally {
      setIsLoading(false)
    }
  }, [forgetCart, language, loadLineFacts, t.genericError])

  const lines = useMemo<CartLineView[]>(() => {
    return (cart?.items ?? []).map((item) => {
      const extra = item.variant_id ? facts[item.variant_id] : undefined
      const quantity = Number(item.quantity)
      const unitPrice = Number(item.unit_price)
      return {
        id: item.id,
        variantId: item.variant_id ?? null,
        productId: item.product_id ?? null,
        title: item.title ?? '',
        productTitle: language === 'my' && extra?.titleMy
          ? extra.titleMy : item.product_title ?? item.title ?? '',
        variantTitle: item.variant_title ?? null,
        sku: extra?.sku ?? null,
        thumbnail: item.thumbnail ?? null,
        handle: extra?.handle ?? item.product_handle ?? null,
        quantity,
        unitPrice,
        lineTotal: Number(item.total ?? unitPrice * quantity),
        inventoryQuantity: extra?.inventory ?? null,
      }
    })
  }, [cart, facts, language])

  const itemCount = useMemo(() => lines.reduce((sum, line) => sum + line.quantity, 0), [lines])

  const cartSubtotal = useMemo(() => {
    const fromCart = cart?.item_subtotal ?? cart?.subtotal
    if (fromCart != null) return Number(fromCart)
    return lines.reduce((sum, line) => sum + line.lineTotal, 0)
  }, [cart, lines])

  const voucherKey = useMemo(() => {
    if (!voucherCode || !cart?.id || !cart.items?.length) return ''
    return JSON.stringify([cart.id, voucherCode, voucherRevision,
      cart.items.map((item) => [item.id, item.quantity, item.unit_price])])
  }, [cart, voucherCode, voucherRevision])

  useEffect(() => {
    if (!voucherKey || !cartId || !voucherCode) return
    let cancelled = false
    setVoucherResult(null)
    void quoteMaxxVoucher(cartId, voucherCode, token()).then(
      (quote) => {
        if (!cancelled) setVoucherResult({ key: voucherKey, quote })
      },
      (caught) => {
        if (!cancelled) setVoucherResult({
          key: voucherKey,
          error: describeError(caught, language, t.genericError),
        })
      },
    )
    return () => { cancelled = true }
  }, [cartId, language, t.genericError, voucherCode, voucherKey])

  const currentVoucherResult = voucherResult?.key === voucherKey ? voucherResult : null
  const voucherStatus = !voucherKey ? 'idle' : currentVoucherResult?.quote
    ? currentVoucherResult.quote.requires_auth ? 'preview' : 'valid'
    : currentVoucherResult?.error ? 'invalid' : 'checking'
  const voucherError = currentVoucherResult?.error ?? ''
  const subtotal = currentVoucherResult?.quote?.subtotal_mmk ?? cartSubtotal
  const discountTotal = currentVoucherResult?.quote?.discount_mmk ?? Number(cart?.discount_total ?? 0)
  const total = currentVoucherResult?.quote?.total_mmk ?? Number(cart?.total ?? Math.max(cartSubtotal - discountTotal, 0))

  /** Re-checks the cart against the server and catalog stock before checkout. */
  const revalidate = useCallback(async (): Promise<{ ok: boolean; message: string }> => {
    const id = cartIdRef.current
    if (!id) return { ok: false, message: t.cartEmptyText }
    try {
      const fresh = await getCart(id, token())
      setCart(fresh)
      if (fresh.completed_at) {
        forgetCart()
        return { ok: false, message: t.cartStockError }
      }
      const freshLines = fresh.items ?? []
      if (!freshLines.length) return { ok: false, message: t.cartEmptyText }
      const overStock = freshLines.find((item) => {
        const extra = item.variant_id ? facts[item.variant_id] : undefined
        return extra?.inventory != null && Number(item.quantity) > extra.inventory
      })
      return overStock ? { ok: false, message: t.stockWarning } : { ok: true, message: '' }
    } catch (caught) {
      return { ok: false, message: describeError(caught, language, t.genericError) }
    }
  }, [facts, forgetCart, language, t])

  const setVoucherCode = useCallback((code: string) => {
    const cleaned = code.trim().toUpperCase().slice(0, 60)
    setVoucherCodeState(cleaned)
    setVoucherRevision((revision) => revision + 1)
    writeText(STORAGE_KEYS.voucher, cleaned)
  }, [])

  /** After an order the cart must not be reused: the backend stamped it with the order id. */
  const resetAfterOrder = useCallback(() => {
    forgetCart()
    setVoucherCode('')
    setView('done')
  }, [forgetCart, setVoucherCode])

  const value = useMemo<CartContextValue>(
    () => ({
      cartId,
      cart,
      lines,
      itemCount,
      subtotal,
      discountTotal,
      total,
      currencyCode: cart?.currency_code ?? 'mmk',
      isLoading,
      isBusy,
      error,
      voucherCode,
      voucherStatus,
      voucherError,
      voucherHint: t.voucherHint,
      setVoucherCode,
      addItem,
      setQuantity,
      removeLine,
      refresh,
      revalidate,
      resetAfterOrder,
      view,
      setView,
      isOpen,
      openCart: (nextView: CartView = 'cart') => {
        setView(nextView)
        setIsOpen(true)
      },
      closeCart: () => {
        setIsOpen(false)
        setView('cart')
      },
    }),
    [
      addItem,
      cart,
      cartId,
      discountTotal,
      error,
      isLoading,
      isBusy,
      isOpen,
      itemCount,
      lines,
      refresh,
      removeLine,
      resetAfterOrder,
      setQuantity,
      setVoucherCode,
      subtotal,
      t.voucherHint,
      total,
      view,
      voucherCode,
      voucherStatus,
      voucherError,
    ],
  )

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart(): CartContextValue {
  const context = useContext(CartContext)
  if (!context) throw new Error('useCart must be used inside CartProvider')
  return context
}
