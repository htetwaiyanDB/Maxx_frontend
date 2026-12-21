import { useEffect, useMemo, useState, type FormEvent, type MouseEvent } from 'react'
import {
  ArrowRight,
  ImageOff,
  LogOut,
  MessageCircle,
  Package,
  Pencil,
  Phone,
  RefreshCw,
  Search,
  ShoppingBag,
  TriangleAlert,
  UserRound,
} from 'lucide-react'
import { cancelMaxxOrder, getMaxxOrderDetail, getMyMaxxOrders } from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { formatDate } from '../lib/format'
import { navigate } from '../lib/router'
import { supportTelLink, supportViberLink } from '../lib/support'
import { customerStageLabels, fillTemplate, timelineStageLabel } from '../i18n'
import { regionName } from '../data/myanmar'
import { STORAGE_KEYS, readJson } from '../lib/storage'
import { useOrders } from '../contexts/OrdersContext'
import { useLanguage } from '../contexts/LanguageContext'
import { useAuth } from '../contexts/AuthContext'
import { useCart } from '../contexts/CartContext'
import { useToast } from '../contexts/ToastContext'
import { useCatalog } from '../hooks/useCatalog'
import {
  customerProgress,
  deriveTimelineStage,
  storedOrderToView,
  toOrderView,
  type OrderView,
} from '../lib/order-view'
import type { MaxxCustomerOrderDetail, MaxxOrderStatus, MaxxOrderSummary } from '../types/maxx'
import { ConfirmDialog } from '../components/common/ConfirmDialog'
import { EmptyState, ErrorState, SkeletonLines } from '../components/common/States'
import { AfterSalesForm } from '../features/orders/AfterSalesForm'
import { DispatchPanel } from '../features/orders/DispatchPanel'
import { OrderTimeline } from '../features/orders/OrderTimeline'

const PAGE_SIZE = 20

const orderTotalLabel = (amount: number | null | undefined, formatPrice: (value: number) => string) =>
  typeof amount === 'number' && Number.isFinite(amount) && amount > 0 ? formatPrice(amount) : '—'

function OrderItemThumbnail({ sources }: { sources: (string | null | undefined)[] }) {
  const [failedSources, setFailedSources] = useState<string[]>([])
  const imageSrc = [...new Set(sources.filter((value): value is string => Boolean(value)))].find(
    (source) => !failedSources.includes(source),
  )

  return (
    <span className="order-item-thumbnail">
      {imageSrc ? (
        <img
          src={imageSrc}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailedSources((current) => [...current, imageSrc])}
        />
      ) : (
        <ImageOff size={21} aria-hidden="true" />
      )}
    </span>
  )
}

/**
 * Status groups the list asks the server for. `GET /store/maxx/orders` accepts a
 * comma-separated `status` filter and validates every value (B1).
 */
const FILTERS: Record<'all' | 'open' | 'completed' | 'cancelled', MaxxOrderStatus[]> = {
  all: [],
  open: [
    'pending',
    'awaiting_customer_confirmation',
    'awaiting_payment',
    'confirmed',
    'preparing',
    'packed',
    'dispatched',
  ],
  completed: ['completed'],
  cancelled: ['cancelled', 'expired', 'returned'],
}

type FilterKey = keyof typeof FILTERS

export function OrdersPage({ orderId }: { orderId: string | null }) {
  return orderId ? <OrderDetail identifier={orderId} /> : <OrdersList />
}

function OrdersList() {
  const { t, language, formatPrice } = useLanguage()
  const auth = useAuth()
  const { orders } = useOrders()
  const [filter, setFilter] = useState<FilterKey>('all')
  const [serverOrders, setServerOrders] = useState<MaxxOrderSummary[]>([])
  const [serverCount, setServerCount] = useState(0)
  const [loading, setLoading] = useState(false)
  const [loadingMore, setLoadingMore] = useState(false)
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const token = auth.token

  useEffect(() => {
    if (!token) {
      setServerOrders([])
      setServerCount(0)
      setError('')
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    getMyMaxxOrders({ token, limit: PAGE_SIZE, offset: 0, status: FILTERS[filter] })
      .then((result) => {
        if (cancelled) return
        setServerOrders(result.orders)
        setServerCount(result.count)
      })
      .catch((caught: unknown) => {
        if (!cancelled) setError(describeError(caught, language, t.ordersLoadError))
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [filter, language, reloadKey, t.ordersLoadError, token])

  const loadMore = async () => {
    if (!token) return
    setLoadingMore(true)
    try {
      const result = await getMyMaxxOrders({
        token,
        limit: PAGE_SIZE,
        offset: serverOrders.length,
        status: FILTERS[filter],
      })
      setServerOrders((current) => [
        ...current,
        ...result.orders.filter((order) => !current.some((existing) => existing.id === order.id)),
      ])
      setServerCount(result.count)
    } catch (caught) {
      setError(describeError(caught, language, t.ordersLoadError))
    } finally {
      setLoadingMore(false)
    }
  }

  const filters: Array<{ key: FilterKey; label: string }> = [
    { key: 'all', label: t.ordersFilterAll },
    { key: 'open', label: t.ordersFilterOpen },
    { key: 'completed', label: t.ordersFilterCompleted },
    { key: 'cancelled', label: t.ordersFilterCancelled },
  ]

  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    navigate(to)
  }

  return (
    <div className="orders-page">
      <div className={`orders-layout${auth.isAuthenticated ? ' has-account' : ''}`}>
      <div className="catalog-heading">
        <span className="eyebrow">{t.orders}</span>
        <h1>{t.ordersTitle}</h1>
        <p className="catalog-intro">{t.ordersIntro}</p>
        <div className="orders-heading-actions">
          <a className="support-phone" href="/track" onClick={go('/track')}>
            <Search size={14} aria-hidden="true" /> {t.trackOrderCta}
          </a>
          {auth.isAuthenticated && (
            <button
              className="continue-shopping"
              type="button"
              onClick={() => setReloadKey((value) => value + 1)}
              disabled={loading}
            >
              <RefreshCw size={14} aria-hidden="true" /> {t.ordersRefresh}
            </button>
          )}
        </div>
      </div>

        <div className="orders-main">
      {!auth.isAuthenticated && <SignInPanel />}

      {auth.isAuthenticated && (
        <div className="order-filters" role="group" aria-label={t.ordersFilterLabel}>
          {filters.map((entry) => (
            <button
              key={entry.key}
              type="button"
              className={filter === entry.key ? 'is-active' : ''}
              aria-pressed={filter === entry.key}
              onClick={() => setFilter(entry.key)}
            >
              {entry.label}
            </button>
          ))}
        </div>
      )}

      {error && (
        <ErrorState
          message={error}
          retryLabel={t.retry}
          onRetry={() => setReloadKey((value) => value + 1)}
        />
      )}

      {auth.isAuthenticated ? (
        loading && !serverOrders.length ? (
          <div className="order-loading" aria-busy="true">
            <p className="filter-note">{t.ordersLoading}</p>
            <SkeletonLines count={3} />
          </div>
        ) : serverOrders.length ? (
          <section className="order-list" aria-label={t.ordersTitle}>
            {serverOrders.map((order) => (
              <ServerOrderCard key={order.id} order={order} />
            ))}
          </section>
        ) : (
          !error && (
            <EmptyState
              icon={<ShoppingBag size={25} aria-hidden="true" />}
              title={t.ordersEmpty}
              text={t.ordersEmptyText}
              actionLabel={t.catalog}
              onAction={() => navigate('/products')}
            />
          )
        )
      ) : orders.length ? (
        <section className="order-list" aria-label={t.ordersTitle}>
          {orders.map((order) => (
            <article className="order-card" key={order.id}>
              <header className="order-card-top">
                <div className="order-card-identity">
                  <strong>{order.display_id}</strong>
                  <span>{formatDate(order.created_at, language)}</span>
                </div>
                <OrderStageChip
                  orderStatus={order.order_status}
                  paymentStatus={order.payment_status}
                  deliveryStatus={order.delivery_status}
                />
              </header>
              <div className="order-card-body">
                <p className="order-card-count">{order.items.length} {t.items}</p>
                {order.items[0] && (
                  <div className="order-card-product">
                    {order.items[0].thumbnail && <OrderItemThumbnail sources={[order.items[0].thumbnail]} />}
                    <p>{order.items[0].title}</p>
                  </div>
                )}
              </div>
              <footer className="order-card-footer">
                <span className="order-card-total">
                  <small>{t.orderTotal}</small>
                  <strong title={Number(order.total_mmk) > 0 ? undefined : t.priceUnavailable}>
                    {orderTotalLabel(order.total_mmk, formatPrice)}
                  </strong>
                </span>
                <a href={`/orders/${order.id}`} onClick={go(`/orders/${order.id}`)}>
                  {t.orderDetails} <ArrowRight size={14} aria-hidden="true" />
                </a>
              </footer>
            </article>
          ))}
        </section>
      ) : (
        <EmptyState
          icon={<ShoppingBag size={25} aria-hidden="true" />}
          title={t.ordersEmpty}
          text={t.ordersEmptyText}
          actionLabel={t.catalog}
          onAction={() => navigate('/products')}
        />
      )}

      {auth.isAuthenticated && !loading && (
        <div className="orders-footer-bar">
          <span className="filter-note">{fillTemplate(t.ordersCountLabel, { count: serverCount })}</span>
          {serverOrders.length < serverCount && (
            <button
              className="continue-shopping"
              type="button"
              onClick={() => void loadMore()}
              disabled={loadingMore}
            >
              {loadingMore ? t.waiting : t.ordersLoadMore}
            </button>
          )}
        </div>
      )}
        </div>
        {auth.isAuthenticated && <aside className="orders-sidebar" aria-label={t.profileTitle}><ProfileCard /></aside>}
      </div>
    </div>
  )
}

/**
 * Row label for the four-stage progress. The list answer carries the same three
 * statuses as the detail page, so a card can never contradict the track.
 */
function OrderStageChip({
  orderStatus,
  paymentStatus,
  deliveryStatus,
}: {
  orderStatus: string
  paymentStatus?: string | null
  deliveryStatus?: string | null
}) {
  const { language } = useLanguage()
  const progress = customerProgress(
    [],
    deriveTimelineStage({ orderStatus, paymentStatus, deliveryStatus }),
  )
  const label = progress.cancelled
    ? timelineStageLabel('cancelled', language)
    : customerStageLabels[language][progress.current]
  const tone = progress.cancelled
    ? 'is-cancelled'
    : progress.current === 'completed'
      ? 'is-done'
      : 'is-open'

  return <span className={`order-stage ${tone}`}>{label}</span>
}

function ServerOrderCard({ order }: { order: MaxxOrderSummary }) {
  const { t, language, formatPrice } = useLanguage()
  const preview = order.items_preview[0]
  const total = order.total_amount > 0 ? order.total_amount : order.total_mmk

  return (
    <article className="order-card">
      <header className="order-card-top">
        <div className="order-card-identity">
          <strong>{order.display_id}</strong>
          <span>{formatDate(order.created_at, language)}</span>
        </div>
        <OrderStageChip
          orderStatus={order.order_status}
          paymentStatus={order.payment_status}
          deliveryStatus={order.delivery_status}
        />
      </header>
      <div className="order-card-body">
        <p className="order-card-count">{fillTemplate(t.ordersItemCount, { count: order.item_count })}</p>
        {preview && (
          <div className="order-card-product">
            {preview.thumbnail && <OrderItemThumbnail sources={[preview.thumbnail]} />}
            <p>{preview.title}</p>
          </div>
        )}
      </div>
      <footer className="order-card-footer">
        <span className="order-card-total">
          <small>{t.orderTotal}</small>
          <strong title={Number(total) > 0 ? undefined : t.priceUnavailable}>
            {orderTotalLabel(total, formatPrice)}
          </strong>
        </span>
        <a
          href={`/orders/${order.id}`}
          onClick={(event) => {
            event.preventDefault()
            navigate(`/orders/${order.id}`)
          }}
        >
          {t.orderDetails} <ArrowRight size={14} aria-hidden="true" />
        </a>
      </footer>
    </article>
  )
}

/**
 * Guest order history. The list endpoint needs a customer token, so the phone
 * number is verified here instead of sending the visitor to checkout first.
 */
function SignInPanel() {
  const { t } = useLanguage()
  const auth = useAuth()
  const [phone, setPhone] = useState('')
  const [code, setCode] = useState('')

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!auth.challengeActive) {
      await auth.sendCode(phone)
      return
    }
    const result = await auth.verifyCode(code)
    if (result.ok) {
      setCode('')
      setPhone('')
    }
  }

  return (
    <section className="profile-card orders-signin" aria-label={t.ordersSignInTitle}>
      <div className="orders-signin-copy">
        <h2>{t.ordersSignInTitle}</h2>
        <p className="filter-note">{t.ordersSignInText}</p>
      </div>
      <form className="sign-in-form" onSubmit={submit}>
        {!auth.challengeActive ? (
          <>
            <label htmlFor="orders-phone">{t.phoneLabel}</label>
            <input
              id="orders-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={t.phonePlaceholder}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              required
            />
            <button className="checkout-button" type="submit" disabled={auth.isBusy}>
              {auth.isBusy ? t.waiting : t.sendCode}
            </button>
          </>
        ) : (
          <>
            <label htmlFor="orders-code">{t.otpCodeLabel}</label>
            <input
              id="orders-code"
              type="text"
              inputMode="numeric"
              autoComplete="one-time-code"
              placeholder="123456"
              maxLength={10}
              value={code}
              onChange={(event) => setCode(event.target.value)}
              required
            />
            <p className="checkout-hint">
              {t.otpSentTo} {auth.challengePhone}
            </p>
            <button className="checkout-button" type="submit" disabled={auth.isBusy}>
              {auth.isBusy ? t.waiting : t.verifyCode}
            </button>
            <button
              className="continue-shopping"
              type="button"
              onClick={() => {
                auth.changePhone()
                setCode('')
              }}
            >
              {t.changePhone}
            </button>
          </>
        )}
        {auth.error && (
          <p className="checkout-error" role="alert">
            {auth.error}
          </p>
        )}
      </form>
    </section>
  )
}

function ProfileCard() {
  const { t } = useLanguage()
  const auth = useAuth()
  const [name, setName] = useState('')
  const [editingName, setEditingName] = useState(false)
  useEffect(() => { setName(auth.customer?.first_name ?? '') }, [auth.customer?.first_name])
  const saved = useMemo(() => readJson<{ id: string; name: string } | null>(STORAGE_KEYS.motorcycle, null), [])

  return (
    <section className="profile-card account-card" aria-label={t.profileTitle}>
      <div className="account-card-main">
        <span className="account-avatar" aria-hidden="true"><UserRound size={24} /></span>
        <div className="account-identity">
          <span className="account-eyebrow">{t.profileTitle}</span>
          <h2>{auth.customer?.first_name || t.verifiedPhoneLabel}</h2>
          <p>{auth.verifiedPhone}</p>
        </div>
      </div>
      {saved?.name && <p className="account-motorcycle">{t.savedMotorcycleLabel}: <strong>{saved.name}</strong></p>}
      <div className="account-actions">
        <button className="account-edit-trigger" type="button" aria-expanded={editingName}
          aria-controls={editingName ? 'account-edit-form' : undefined}
          onClick={() => setEditingName((value) => !value)}>
          <Pencil size={15} aria-hidden="true" /> {t.profileEditName}
        </button>
        <button className="account-signout" type="button" onClick={auth.signOut} disabled={auth.isBusy}>
          <LogOut size={16} aria-hidden="true" /> {t.signOutLabel}
        </button>
      </div>
      {editingName && (
        <form id="account-edit-form" className="account-edit-form checkout-field" onSubmit={async (event) => {
          event.preventDefault()
          if (await auth.updateProfile(name)) setEditingName(false)
        }}>
          <label htmlFor="profile-name">{t.nameLabel}</label>
          <div className="account-edit-row">
            <input id="profile-name" value={name} maxLength={100} required
              onChange={(event) => setName(event.target.value)} />
            <button className="continue-shopping" type="submit" disabled={auth.isBusy}>
              {t.saveName}
            </button>
          </div>
        </form>
      )}
      {auth.error && <p className="checkout-error" role="alert">{auth.error}</p>}
    </section>
  )
}

/**
 * Order detail. The server answer wins; the device snapshot is used while it
 * loads and when nobody is signed in (it is the only data that exists then).
 */
function OrderDetail({ identifier }: { identifier: string }) {
  const { t, language } = useLanguage()
  const { token } = useAuth()
  const { orders } = useOrders()
  const [detail, setDetail] = useState<MaxxCustomerOrderDetail | null>(null)
  const [loading, setLoading] = useState(Boolean(token))
  const [error, setError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)

  const deviceOrder = useMemo(
    () => orders.find((order) => order.id === identifier || order.display_id === identifier) ?? null,
    [identifier, orders],
  )

  useEffect(() => {
    if (!token) {
      setLoading(false)
      return
    }
    let cancelled = false
    setLoading(true)
    setError('')
    getMaxxOrderDetail(identifier, token)
      .then((value) => {
        if (cancelled) return
        setDetail(value)
        setLoading(false)
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(describeError(caught, language, t.orderDetailLoadError))
        setLoading(false)
      })
    return () => {
      cancelled = true
    }
  }, [identifier, language, reloadKey, t.orderDetailLoadError, token])

  const view = detail ? toOrderView(detail) : deviceOrder ? storedOrderToView(deviceOrder) : null

  if (loading && !view) {
    return (
      <div className="order-detail" aria-busy="true">
        <p className="filter-note">{t.ordersLoading}</p>
        <SkeletonLines count={6} />
      </div>
    )
  }

  if (!view) {
    return (
      <EmptyState
        icon={<TriangleAlert size={24} aria-hidden="true" />}
        title={t.orderNotFoundTitle}
        text={error || t.orderNotFoundText}
        actionLabel={t.trackOrderCta}
        onAction={() => navigate('/track')}
      >
        <p className="filter-note">{t.ordersDeviceNote}</p>
      </EmptyState>
    )
  }

  return (
    <OrderDetailView
      view={view}
      error={error}
      onRefresh={() => setReloadKey((value) => value + 1)}
    />
  )
}

function OrderDetailView({
  view,
  error,
  onRefresh,
}: {
  view: OrderView
  error?: string
  onRefresh: () => void
}) {
  const { t, language, formatPrice } = useLanguage()
  const { token } = useAuth()
  const cart = useCart()
  const { orders, replaceOrder } = useOrders()
  const { notify } = useToast()
  const { data } = useCatalog()

  const [cancelOpen, setCancelOpen] = useState(false)
  const [cancelBusy, setCancelBusy] = useState(false)
  const [actionError, setActionError] = useState('')
  const [showAfterSales, setShowAfterSales] = useState(false)
  const [reorderBusy, setReorderBusy] = useState(false)

  const go = (to: string) => (event: MouseEvent<HTMLAnchorElement>) => {
    event.preventDefault()
    navigate(to)
  }

  const reorder = async () => {
    setReorderBusy(true)
    setActionError('')
    const products = data?.products ?? []
    let added = 0
    let skipped = 0
    for (const item of view.items) {
      const product = products.find((candidate) => candidate.id === item.productId)
      const variant =
        product?.variants.find((candidate) => candidate.id === item.variantId) ?? product?.variants[0]
      if (!product || !variant || (variant.inventoryQuantity != null && variant.inventoryQuantity <= 0)) {
        skipped += 1
        continue
      }
      const quantity = Math.min(item.quantity, variant.inventoryQuantity ?? item.quantity)
      await cart.addItem({ variantId: variant.id, quantity })
      added += 1
    }
    setReorderBusy(false)
    if (!added) {
      setActionError(t.reorderNone)
      return
    }
    notify(t.reorderAdded)
    if (skipped) setActionError(fillTemplate(t.reorderSkipped, { count: skipped }))
    cart.openCart('cart')
  }

  const cancel = async () => {
    setCancelOpen(false)
    setActionError('')
    if (!token) {
      setActionError(t.needPhoneVerification)
      return
    }
    setCancelBusy(true)
    try {
      const updated = await cancelMaxxOrder(view.id, token)
      if (orders.some((order) => order.id === updated.id)) {
        const { phone_number: _phone, ...rest } = updated
        replaceOrder(rest)
      }
      notify(t.cancelSuccess)
      onRefresh()
    } catch (caught) {
      setActionError(describeError(caught, language, t.cancelUnavailable))
    } finally {
      setCancelBusy(false)
    }
  }

  const preferenceLabel =
    view.deliveryPreference === 'bus_gate' ? t.deliveryBusGate : t.deliveryDirect
  const address = view.shippingAddress

  return (
    <div className="order-detail">
      <a className="pd-back" href="/orders" onClick={go('/orders')}>
        ← {t.backToOrders}
      </a>

      <header className="order-detail-head">
        <div>
          <span className="eyebrow">{t.orderDetails}</span>
          <h1>{view.displayId}</h1>
          <p>
            {t.orderDate}: {formatDate(view.createdAt, language)}
          </p>
        </div>
        <strong className="order-detail-total">{formatPrice(view.total)}</strong>
      </header>

      <OrderTimeline
        events={view.timeline}
        orderStatus={view.orderStatus}
        paymentStatus={view.paymentStatus}
        deliveryStatus={view.deliveryStatus}
      />

      {view.source === 'device' && <p className="filter-note">{t.orderDeviceOnlyNote}</p>}
      {view.cancelledReason && (
        <p className="checkout-hint">
          {t.cancelOrder}: {view.cancelledReason}
        </p>
      )}

      <div className="order-detail-grid">
        <section className="order-panel">
          <h2>{t.orderItemsTitle}</h2>
          <ul className="review-lines">
            {view.items.map((item) => {
              const catalogProduct =
                data?.products.find((product) =>
                  product.variants.some((variant) => variant.sku && variant.sku === item.sku),
                ) ??
                data?.products.find(
                  (product) =>
                    product.id === item.productId ||
                    product.variants.some((variant) => variant.id === item.variantId),
                )

              return (
                <li className="order-item-row" key={item.key}>
                  <OrderItemThumbnail sources={[item.thumbnail, ...(catalogProduct?.images ?? [])]} />
                  <span className="order-line-copy">
                    <span>{item.title} × {item.quantity}</span>
                    {item.sku && <small>SKU {item.sku}</small>}
                  </span>
                  <strong>{formatPrice(item.lineTotal)}</strong>
                </li>
              )
            })}
          </ul>

          <div className="checkout-totals">
            <div>
              <span>{t.subtotal}</span>
              <strong>{formatPrice(view.subtotal)}</strong>
            </div>
            {view.discount > 0 && (
              <div>
                <span>
                  {t.discount}
                  {view.voucherCode ? ` (${view.voucherCode})` : ''}
                </span>
                <strong>-{formatPrice(view.discount)}</strong>
              </div>
            )}
            <div>
              <span>{t.deliveryFee}</span>
              <strong>{view.deliveryFee > 0 ? formatPrice(view.deliveryFee) : t.deliveryToConfirm}</strong>
            </div>
            <div className="checkout-totals-grand">
              <span>{t.total}</span>
              <strong>{formatPrice(view.total)}</strong>
            </div>
          </div>
        </section>

        <section className="order-panel">
          <h2>{t.reviewDelivery}</h2>
          <ul className="detail-list">
            {view.customerName && (
              <li>
                <span>{t.nameLabel}</span>
                <strong>{view.customerName}</strong>
              </li>
            )}
            {view.maskedPhone && (
              <li>
                <span>{t.maskedPhoneLabel}</span>
                <strong>{view.maskedPhone}</strong>
              </li>
            )}
            <li>
              <span>{t.regionLabel}</span>
              <strong>{regionName(view.region, language)}</strong>
            </li>
            <li>
              <span>{t.townshipLabel}</span>
              <strong>{view.township}</strong>
            </li>
            <li>
              <span>{t.deliveryTitle}</span>
              <strong>{preferenceLabel}</strong>
            </li>
            {address?.street && (
              <li>
                <span>{t.streetLabel}</span>
                <strong>{address.street}</strong>
              </li>
            )}
            {address?.ward && (
              <li>
                <span>{t.wardLabel}</span>
                <strong>{address.ward}</strong>
              </li>
            )}
            {address?.bus_gate_name && (
              <li>
                <span>{t.deliveryBusGate}</span>
                <strong>{address.bus_gate_name}</strong>
              </li>
            )}
            {address?.gate_branch && (
              <li>
                <span>{t.gateBranchLabel}</span>
                <strong>{address.gate_branch}</strong>
              </li>
            )}
            {address?.receiver_name && (
              <li>
                <span>{t.receiverLabel}</span>
                <strong>{address.receiver_name}</strong>
              </li>
            )}
          </ul>
          <p className="checkout-hint">{t.deliveryConfirmNotice}</p>
          <p className="checkout-hint">{t.paymentNote}</p>
        </section>

        <section className="order-panel">
          <h2>{t.dispatchInfo}</h2>
          <DispatchPanel details={view.dispatchDetails} />

          <h3>{t.trackingInfo}</h3>
          {view.deliveryTracking ? (
            <TrackingEntries value={view.deliveryTracking} />
          ) : (
            <p className="filter-note">{t.trackingEmpty}</p>
          )}

          <p className="filter-note">
            {t.lastUpdated}: {formatDate(view.updatedAt ?? view.createdAt, language)}
          </p>
        </section>
      </div>

      {(actionError || error) && (
        <p className="checkout-error" role="alert">
          {actionError || error}
        </p>
      )}

      <div className="order-actions">
        <button
          className="checkout-button"
          type="button"
          onClick={() => void reorder()}
          disabled={reorderBusy || cart.isBusy}
        >
          <RefreshCw size={15} aria-hidden="true" /> {reorderBusy ? t.waiting : t.reorder}
        </button>
        <button className="continue-shopping" type="button" onClick={() => setShowAfterSales((value) => !value)}>
          <Package size={15} aria-hidden="true" /> {t.afterSales}
        </button>
        {view.orderStatus !== 'cancelled' && view.orderStatus !== 'completed' && (
          <button
            className="continue-shopping"
            type="button"
            onClick={() => setCancelOpen(true)}
            disabled={cancelBusy}
          >
            {cancelBusy ? t.waiting : t.cancelOrder}
          </button>
        )}
        <a className="support-phone" href="/track" onClick={go('/track')}>
          <Search size={14} aria-hidden="true" /> {t.trackOrderCta}
        </a>
        <a className="support-phone" href={supportTelLink}>
          <Phone size={14} aria-hidden="true" /> {t.contactSupport}
        </a>
        <a className="support-phone" href={supportViberLink}>
          <MessageCircle size={14} aria-hidden="true" /> {t.viberSupport}
        </a>
      </div>
      <p className="checkout-hint">{t.reorderPriceNote}</p>

      {showAfterSales && <AfterSalesForm order={{ id: view.id, display_id: view.displayId }} />}

      <ConfirmDialog
        open={cancelOpen}
        title={t.cancelConfirm}
        text={t.cancelConfirmText}
        confirmLabel={t.cancelOrder}
        cancelLabel={t.cancel}
        onCancel={() => setCancelOpen(false)}
        onConfirm={() => void cancel()}
      />
    </div>
  )
}

function TrackingEntries({ value }: { value: Record<string, unknown> }) {
  const { t } = useLanguage()
  const entries = Object.entries(value).filter(
    ([, entry]) => typeof entry === 'string' || typeof entry === 'number' || typeof entry === 'boolean',
  )
  if (!entries.length) return <p className="filter-note">{t.trackingEmpty}</p>

  return (
    <ul className="detail-list">
      {entries.map(([key, entry]) => (
        <li key={key}>
          <span>{key.replace(/_/g, ' ')}</span>
          <strong>{String(entry)}</strong>
        </li>
      ))}
    </ul>
  )
}



