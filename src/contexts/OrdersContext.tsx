import { createContext, useCallback, useContext, useMemo, useState, type ReactNode } from 'react'
import type { MaxxPublicOrder } from '../types/maxx'
import { STORAGE_KEYS, readJson, writeJson } from '../lib/storage'

/**
 * Order snapshot kept on the device.
 *
 * The MaxX backend has no store endpoint to list orders yet
 * (API_INTEGRATION_GAP_REPORT.md GAP-1/GAP-2), so the payload returned by
 * `POST /store/maxx/checkout` is the only real order data available. The phone
 * number is stripped before storing; nothing here is presented as server-synced.
 */
export type StoredOrder = Omit<MaxxPublicOrder, 'phone_number'>

const MAX_STORED = 25

type OrdersContextValue = {
  orders: StoredOrder[]
  saveOrder: (order: MaxxPublicOrder) => void
  replaceOrder: (order: StoredOrder) => void
  removeOrder: (orderId: string) => void
  findOrder: (orderId: string) => StoredOrder | undefined
}

const OrdersContext = createContext<OrdersContextValue | null>(null)

function stripPhone(order: MaxxPublicOrder): StoredOrder {
  const { phone_number: _phone, ...rest } = order
  return rest
}

export function OrdersProvider({ children }: { children: ReactNode }) {
  const [orders, setOrders] = useState<StoredOrder[]>(() => {
    const stored = readJson<StoredOrder[]>(STORAGE_KEYS.orders, [])
    return Array.isArray(stored) ? stored.filter((order) => Boolean(order?.id)) : []
  })

  const persist = useCallback((next: StoredOrder[]) => {
    const capped = next.slice(0, MAX_STORED)
    setOrders(capped)
    writeJson(STORAGE_KEYS.orders, capped)
  }, [])

  const value = useMemo<OrdersContextValue>(
    () => ({
      orders,
      saveOrder: (order) => persist([stripPhone(order), ...orders.filter((item) => item.id !== order.id)]),
      replaceOrder: (order) => persist(orders.map((item) => (item.id === order.id ? order : item))),
      removeOrder: (orderId) => persist(orders.filter((item) => item.id !== orderId)),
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
