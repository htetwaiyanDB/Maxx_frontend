import type {
  MaxxCustomerOrderDetail,
  MaxxDispatchDetails,
  MaxxPublicOrder,
  MaxxTimelineEvent,
  MaxxTrackedOrder,
} from '../types/maxx'
import { TIMELINE_STAGE_ORDER, type CustomerStage, type TimelineStage, CUSTOMER_STAGE_ORDER } from '../i18n'

/**
 * One normalised shape for every order screen.
 *
 * Three sources feed the detail page — `GET /store/maxx/orders/:id`, the
 * `POST /store/maxx/checkout` payload kept on the device, and the tracking
 * answer — so the views are mapped here instead of repeating the field names in
 * JSX. Nothing is invented: a missing server field stays `null`.
 */
export type OrderViewItem = {
  key: string
  productId: string | null
  variantId: string | null
  title: string
  sku: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
  thumbnail: string | null
}

export type OrderView = {
  id: string
  displayId: string
  orderStatus: string
  paymentStatus: string
  deliveryStatus: string
  items: OrderViewItem[]
  subtotal: number
  discount: number
  deliveryFee: number
  total: number
  voucherCode: string | null
  customerName: string | null
  maskedPhone: string | null
  region: string
  township: string
  deliveryPreference: string
  shippingAddress: MaxxCustomerOrderDetail['shipping_address'] | null
  dispatchDetails: MaxxDispatchDetails | null
  deliveryTracking: Record<string, unknown> | null
  timeline: MaxxTimelineEvent[]
  createdAt: string | null
  updatedAt: string | null
  cancelledReason: string | null
  source: 'server' | 'device'
}

const asNumber = (value: unknown): number => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

const asText = (value: unknown): string => (typeof value === 'string' ? value : '')

function itemsFromDetail(detail: MaxxCustomerOrderDetail): OrderViewItem[] {
  return (detail.items ?? []).map((item, index) => ({
    key: `${item.cart_item_id ?? item.variant_id ?? item.title}-${index}`,
    productId: item.product_id ?? null,
    variantId: item.variant_id ?? null,
    title: item.variant_title ? `${item.title} · ${item.variant_title}` : item.title,
    sku: item.sku ?? null,
    quantity: asNumber(item.quantity),
    unitPrice: asNumber(item.unit_price_mmk),
    lineTotal: asNumber(item.line_total_mmk),
    thumbnail: item.thumbnail ?? null,
  }))
}

export function toOrderView(detail: MaxxCustomerOrderDetail): OrderView {
  return {
    id: detail.id,
    displayId: detail.display_id,
    orderStatus: asText(detail.order_status),
    paymentStatus: asText(detail.payment_status),
    deliveryStatus: asText(detail.delivery_status),
    items: itemsFromDetail(detail),
    subtotal: asNumber(detail.subtotal ?? detail.subtotal_mmk),
    discount: asNumber(detail.discount_amount ?? detail.discount_mmk),
    deliveryFee: asNumber(detail.shipping_fee ?? detail.delivery_fee_mmk),
    total: asNumber(detail.total_amount ?? detail.total_mmk),
    voucherCode: detail.voucher_code ?? null,
    customerName: detail.customer_name || null,
    maskedPhone: detail.masked_phone ?? null,
    region: detail.region,
    township: detail.township,
    deliveryPreference: asText(detail.delivery_preference),
    shippingAddress: detail.shipping_address ?? null,
    dispatchDetails: detail.dispatch_details ?? null,
    deliveryTracking: detail.delivery_tracking ?? null,
    timeline: detail.timeline ?? [],
    createdAt: detail.created_at ?? null,
    updatedAt: detail.updated_at ?? null,
    cancelledReason: detail.cancelled_reason ?? null,
    source: 'server',
  }
}

/** Device snapshot: the checkout payload minus the phone number. */
export function storedOrderToView(order: Omit<MaxxPublicOrder, 'phone_number'>): OrderView {
  const address = order.delivery_details ?? null
  return {
    id: order.id,
    displayId: order.display_id,
    orderStatus: order.order_status,
    paymentStatus: order.payment_status,
    deliveryStatus: order.delivery_status,
    items: (order.items ?? []).map((item, index) => ({
      key: `${item.cart_item_id ?? item.variant_id ?? item.title}-${index}`,
      productId: item.product_id ?? null,
      variantId: item.variant_id ?? null,
      title: item.variant_title ? `${item.title} · ${item.variant_title}` : item.title,
      sku: item.sku ?? null,
      quantity: asNumber(item.quantity),
      unitPrice: asNumber(item.unit_price_mmk),
      lineTotal: asNumber(item.line_total_mmk),
      thumbnail: item.thumbnail ?? null,
    })),
    subtotal: asNumber(order.subtotal_mmk),
    discount: asNumber(order.discount_mmk),
    deliveryFee: asNumber(order.delivery_fee_mmk),
    total: asNumber(order.total_mmk),
    voucherCode: order.voucher_code ?? null,
    customerName: order.customer_name || null,
    maskedPhone: null,
    region: order.region,
    township: order.township,
    deliveryPreference: asText(order.delivery_preference),
    shippingAddress: {
      region: order.region,
      township: order.township,
      delivery_preference: asText(order.delivery_preference),
      street: asText(address?.street) || null,
      ward: asText(address?.ward) || null,
      bus_gate_name: asText(address?.bus_gate_name) || null,
      gate_branch: asText(address?.gate_branch) || null,
      receiver_name: asText(address?.receiver_name) || null,
      transport_company_id: asText(address?.transport_company_id) || null,
    },
    dispatchDetails: (order.dispatch_details ?? null) as MaxxDispatchDetails | null,
    deliveryTracking: order.delivery_tracking ?? null,
    timeline: [],
    createdAt: order.created_at ?? null,
    updatedAt: order.updated_at ?? null,
    cancelledReason: order.cancelled_reason ?? null,
    source: 'device',
  }
}

/**
 * The stage an order is on when no audit-derived timeline is available (a device
 * snapshot, or an order whose audit rows predate the current build).
 */
export function deriveTimelineStage(input: {
  orderStatus?: string | null
  paymentStatus?: string | null
  deliveryStatus?: string | null
}): TimelineStage {
  const order = input.orderStatus ?? ''
  const payment = input.paymentStatus ?? ''
  const delivery = input.deliveryStatus ?? ''

  if (order === 'cancelled' || order === 'expired' || order === 'returned') return 'cancelled'
  if (order === 'completed' || delivery === 'completed') return 'completed'
  if (delivery === 'delivered' || delivery === 'delivered_collected') return 'delivered'
  if (delivery === 'ready_for_collection' || delivery === 'arrived_at_gate') {
    return 'arrived_ready_to_collect'
  }
  if (delivery === 'in_transit') return 'handed_to_transport'
  if (delivery === 'dispatched' || order === 'dispatched') return 'handed_to_transport'
  if (order === 'packed' || delivery === 'ready_for_dispatch') return 'ready_for_dispatch'
  if (order === 'preparing') return 'preparing'
  if (payment === 'refunded' || payment === 'refund_pending') return 'cancelled'
  if (payment === 'paid') return 'payment_confirmed'
  if (payment === 'verification_pending') return 'payment_checking'
  if (payment === 'payment_rejected') return 'waiting_for_payment'
  if (payment === 'payment_instructions_sent' || payment === 'unpaid') return 'waiting_for_payment'
  if (order === 'confirmed' || order === 'awaiting_payment') return 'waiting_for_payment'
  if (order === 'pending' || order === 'awaiting_customer_confirmation') {
    return 'waiting_for_confirmation'
  }
  return 'order_received'
}

export type TimelineProgress = {
  /** Stages to render; `cancelled` replaces the remaining steps when it ends the order. */
  stages: TimelineStage[]
  activeStage: TimelineStage
  activeIndex: number
  cancelled: boolean
  reached: Set<TimelineStage>
}

/**
 * A cancellation is terminal: the customer sees the stages that actually
 * happened and then "Cancelled", not a row of steps that can never be reached.
 *
 * Customer screens use `customerProgress()` below, which collapses this list
 * into the four stages a shopper acts on. This function still describes the
 * full twelve-stage audit for shop-side views.
 */
export function timelineProgress(events: MaxxTimelineEvent[], fallback: TimelineStage): TimelineProgress {
  const reached = new Set<TimelineStage>()
  for (const event of events) reached.add(event.stage)

  const hasEvents = events.length > 0
  const activeStage = hasEvents ? events[events.length - 1].stage : fallback
  if (!hasEvents) {
    // A device snapshot has no audit trail: mark the stage the statuses imply.
    // A cancelled order never passed the later stages, so only "received" and
    // "cancelled" are shown instead of eleven completed steps.
    if (fallback === 'cancelled') {
      reached.add('order_received')
      reached.add('cancelled')
    } else {
      const index = TIMELINE_STAGE_ORDER.indexOf(fallback)
      for (const stage of TIMELINE_STAGE_ORDER.slice(0, index + 1)) reached.add(stage)
    }
  }
  const cancelled = activeStage === 'cancelled'

  const stages: TimelineStage[] = cancelled
    ? [
        ...TIMELINE_STAGE_ORDER.filter((stage) => stage !== 'cancelled' && reached.has(stage)),
        'cancelled',
      ]
    : TIMELINE_STAGE_ORDER.filter((stage) => stage !== 'cancelled')

  return {
    stages,
    activeStage,
    activeIndex: stages.indexOf(activeStage),
    cancelled,
    reached,
  }
}

/** Internal stage → customer stage. `cancelled` has no customer stage. */
const CUSTOMER_STAGE_BY_TIMELINE_STAGE: Record<Exclude<TimelineStage, 'cancelled'>, CustomerStage> = {
  order_received: 'placed',
  waiting_for_confirmation: 'placed',
  waiting_for_payment: 'placed',
  payment_checking: 'processing',
  payment_confirmed: 'processing',
  preparing: 'processing',
  ready_for_dispatch: 'processing',
  handed_to_transport: 'shipping',
  arrived_ready_to_collect: 'shipping',
  delivered: 'completed',
  completed: 'completed',
}

export function customerStageOf(stage: TimelineStage): CustomerStage | null {
  return stage === 'cancelled' ? null : CUSTOMER_STAGE_BY_TIMELINE_STAGE[stage]
}

export type CustomerProgress = {
  /** The four customer stages, always in order. */
  stages: CustomerStage[]
  /** Index of the stage the order is on. */
  activeIndex: number
  current: CustomerStage
  /** The order ended early: later stages are never shown as reached. */
  cancelled: boolean
  reached: Set<CustomerStage>
}

/**
 * Collapses the twelve internal stages into the four a customer can act on.
 *
 * Payment verification, packing and gate hand-off are shop-side detail: they
 * only decide *which* of the four stages is current. A cancelled order keeps
 * the stages it actually reached and stops there, so the customer never sees a
 * row of steps that can no longer happen.
 */
export function customerProgress(events: MaxxTimelineEvent[], fallback: TimelineStage): CustomerProgress {
  const reached = new Set<CustomerStage>()
  let highest = -1
  let cancelled = false

  const mark = (stage: CustomerStage | null) => {
    if (!stage) return
    const index = CUSTOMER_STAGE_ORDER.indexOf(stage)
    if (index < 0) return
    if (index > highest) highest = index
    for (const entry of CUSTOMER_STAGE_ORDER.slice(0, index + 1)) reached.add(entry)
  }

  for (const event of events) {
    if (event.stage === 'cancelled') {
      cancelled = true
      continue
    }
    mark(customerStageOf(event.stage))
  }

  // A device snapshot has no audit trail; the statuses carry the same answer.
  if (!events.length) mark(customerStageOf(fallback))
  if (fallback === 'cancelled') {
    cancelled = true
    mark('placed')
  }
  if (highest < 0) mark('placed')

  return {
    stages: [...CUSTOMER_STAGE_ORDER],
    activeIndex: highest,
    current: CUSTOMER_STAGE_ORDER[highest],
    cancelled,
    reached,
  }
}

/** Tracking answers do not carry the internal order id (the customer only has the number). */
export function trackedOrderToView(order: MaxxTrackedOrder): OrderView {
  return {
    id: order.display_id,
    displayId: order.display_id,
    orderStatus: order.order_status,
    paymentStatus: order.payment_status,
    deliveryStatus: order.delivery_status,
    items: order.items_preview.map((item, index) => ({
      key: `${item.product_id ?? item.title}-${index}`,
      productId: item.product_id,
      variantId: item.variant_id,
      title: item.variant_title ? `${item.title} · ${item.variant_title}` : item.title,
      sku: null,
      quantity: Number(item.quantity) || 0,
      unitPrice: Number(item.unit_price_mmk) || 0,
      lineTotal: Number(item.line_total_mmk) || 0,
      thumbnail: item.thumbnail,
    })),
    subtotal: 0,
    discount: 0,
    deliveryFee: 0,
    total: Number(order.total_amount ?? order.total_mmk) || 0,
    voucherCode: null,
    customerName: null,
    maskedPhone: order.masked_phone,
    region: order.destination_region,
    township: order.destination_township,
    deliveryPreference: '',
    shippingAddress: null,
    dispatchDetails: order.dispatch_details,
    deliveryTracking: null,
    timeline: order.timeline,
    createdAt: order.created_at,
    updatedAt: order.updated_at,
    cancelledReason: null,
    source: 'server',
  }
}

/** Key/value pairs for the dispatch panel; empty values are skipped. */
export function dispatchRows(details: MaxxDispatchDetails | null): Array<{ key: string; value: string }> {
  if (!details) return []
  const fields: Array<[string, unknown]> = [
    ['transport_company', details.transport_company],
    ['bus_gate', details.bus_gate],
    ['gate_branch', details.gate_branch],
    ['waybill_number', details.waybill_number],
    ['receiver_name', details.receiver_name],
    ['courier_or_rider_name', details.courier_or_rider_name],
    ['dispatched_at', details.dispatched_at],
  ]
  return fields
    .map(([key, value]) => ({ key, value: typeof value === 'string' ? value.trim() : '' }))
    .filter((row) => Boolean(row.value))
}

/** `consignment_receipt_image_url` must be http(s) before it is rendered. */
export function receiptUrl(details: MaxxDispatchDetails | null): string | null {
  const url = details?.consignment_receipt_image_url
  if (typeof url !== 'string') return null
  const trimmed = url.trim()
  return /^https?:\/\//i.test(trimmed) ? trimmed : null
}

