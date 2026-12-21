import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { MaxxPublicOrder } from '../types/maxx'
import { STORAGE_KEYS, removeKey } from '../lib/storage'

/**
 * Order snapshot kept in memory for the current page session.
 *
 * Checkout snapshots are retained for a guest or a temporary API failure.
 * Signed-in order reads use the server endpoints in OrdersPage. The phone
 * number is stripped. Full order data is never persisted on the device.
 */
export type StoredOrder = Omit<MaxxPublicOrder, 'phone_number'>

const MAX_STORED = 25

type OrdersContextValue = {
  orders: StoredOrder[]
  saveOrder: (order: MaxxPublicOrder) => void
  replaceOrder: (order: StoredOrder) => void
  removeOrder: (orderId: string) => void
  clearOrders: () => void
  findOrder: (orderId: string) => StoredOrder | undefined
}

const OrdersContext = createContext<OrdersContextValue | null>(null)

function stripPhone(order: MaxxPublicOrder): StoredOrder {
  const { phone_number: _phone, ...rest } = order
  return rest
}

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<StoredOrder[]>(() => {
    // Remove snapshots written by older releases, including delivery details.
    removeKey(STORAGE_KEYS.orders)
    removeKey(STORAGE_KEYS.checkoutProfile)
    return []
  })

  const persist = useCallback((next: StoredOrder[]) => {
    const capped = next.slice(0, MAX_STORED)
    setOrders(capped)
  }, [])

  const value = useMemo<OrdersContextValue>(
    () => ({
      orders,
      saveOrder: (order) => persist([stripPhone(order), ...orders.filter((item) => item.id !== order.id)]),
      replaceOrder: (order) => persist(orders.map((item) => (item.id === order.id ? order : item))),
      removeOrder: (orderId) => persist(orders.filter((item) => item.id !== orderId)),
      clearOrders: () => persist([]),
      findOrder: (orderId) => orders.find((order) => order.id === orderId || order.display_id === orderId),
    }),
    [orders, persist],
  )

  return <OrdersContext.Provider value={value}>{children}</OrdersContext.Provider>
}

export function useOrders(): OrdersContextValue {
  const context = useContext(OrdersContext)
  if (!context) throw new Error('useOrders must be used inside OrdersProvider')
  return context
}
