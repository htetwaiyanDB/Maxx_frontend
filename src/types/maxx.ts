/**
 * Types for the MAX-X Moto storefront.
 *
 * Status values are copied verbatim from the backend's `lib/maxx-status.ts` and
 * order fields from `modules/maxx/checkout.ts#toPublicOrder`, so the UI cannot
 * drift from the API contract.
 */

export type DeliveryPreference = 'direct_delivery' | 'bus_gate' | 'consult'

export type DeliveryChoice = DeliveryPreference

export type MaxxOrderStatus =
  | 'pending'
  | 'awaiting_customer_confirmation'
  | 'awaiting_payment'
  | 'confirmed'
  | 'preparing'
  | 'packed'
  | 'dispatched'
  | 'completed'
  | 'cancelled'
  | 'expired'
  | 'returned'

export type MaxxPaymentStatus =
  | 'unpaid'
  | 'payment_instructions_sent'
  | 'verification_pending'
  | 'payment_rejected'
  | 'paid'
  | 'refund_pending'
  | 'refunded'

export type MaxxDeliveryStatus =
  | 'unfulfilled'
  | 'ready_for_dispatch'
  | 'dispatched'
  | 'in_transit'
  | 'arrived_at_gate'
  | 'ready_for_collection'
  | 'delivered'
  | 'delivered_collected'
  | 'failed'
  | 'completed'

export type MaxxAfterSalesCaseType =
  | 'wrong_item'
  | 'damaged_item'
  | 'missing_item'
  | 'undelivered'
  | 'return_request'

/** One line of `order.items_snapshot` (`buildCheckoutItems` in the backend). */
export type MaxxOrderItemSnapshot = {
  cart_item_id?: string
  variant_id: string | null
  product_id: string | null
  product_title: string
  product_handle?: string | null
  variant_title?: string | null
  sku?: string | null
  title: string
  thumbnail?: string | null
  quantity: number
  cart_unit_price_mmk?: number
  unit_price_mmk: number
  line_total_mmk: number
  tier_applied?: boolean
  tier_min_qty?: number | null
  requires_shipping?: boolean
}

export type MaxxPaymentVerification = {
  decision?: string | null
  received_amount_mmk?: number | null
  verified_at?: string | null
  verification_note?: string | null
}

/** Exactly the JSON returned by `toPublicOrder()`. */
export type MaxxPublicOrder = {
  id: string
  display_id: string
  customer_name: string
  phone_number: string
  region: string
  township: string
  delivery_preference: DeliveryPreference | string
  order_status: MaxxOrderStatus | string
  payment_status: MaxxPaymentStatus | string
  delivery_status: MaxxDeliveryStatus | string
  items: MaxxOrderItemSnapshot[]
  subtotal_mmk: number
  discount_mmk: number
  delivery_fee_mmk: number
  total_mmk: number
  voucher_code?: string | null
  delivery_details?: Record<string, unknown> | null
  payment_instructions?: Record<string, unknown> | null
  payment_evidence?: Record<string, unknown> | null
  payment_verification?: MaxxPaymentVerification | null
  dispatch_details?: Record<string, unknown> | null
  delivery_tracking?: Record<string, unknown> | null
  viber_handoff_url?: string | null
  reservation_expires_at?: string | null
  confirmed_at?: string | null
  cancelled_reason?: string | null
  created_at?: string | null
  updated_at?: string | null
}

/**
 * The twelve customer-visible stages of requirement §5.1.
 * Copied from the backend's `MAXX_TIMELINE_STAGES` (`lib/maxx-customer-view.ts`).
 */
export type MaxxTimelineStage =
  | 'order_received'
  | 'waiting_for_confirmation'
  | 'waiting_for_payment'
  | 'payment_checking'
  | 'payment_confirmed'
  | 'preparing'
  | 'ready_for_dispatch'
  | 'handed_to_transport'
  | 'arrived_ready_to_collect'
  | 'delivered'
  | 'completed'
  | 'cancelled'

/** One row of the `timeline` array in order detail / tracking answers. */
export type MaxxTimelineEvent = {
  stage: MaxxTimelineStage
  action: string
  occurred_at: string | null
  note: string | null
}

/** `items_preview` on the order list and tracking answers (3 lines max). */
export type MaxxOrderPreviewItem = {
  product_id: string | null
  variant_id: string | null
  title: string
  variant_title: string | null
  thumbnail: string | null
  quantity: number
  unit_price_mmk: number
  line_total_mmk: number
}

/** `dispatch_details` as the customer routes project it (receiver phone dropped). */
export type MaxxDispatchDetails = {
  transport_company?: string | null
  bus_gate?: string | null
  gate_branch?: string | null
  waybill_number?: string | null
  consignment_receipt_image_url?: string | null
  receiver_name?: string | null
  courier_or_rider_name?: string | null
  dispatched_at?: string | null
}

/** `GET /store/maxx/orders` row. */
export type MaxxOrderSummary = {
  id: string
  display_id: string
  order_status: MaxxOrderStatus | string
  status: MaxxOrderStatus | string
  fulfillment_stage: MaxxDeliveryStatus | string
  payment_status: MaxxPaymentStatus | string
  delivery_status: MaxxDeliveryStatus | string
  is_open: boolean
  currency_code: string
  total_mmk: number
  total_amount: number
  item_count: number
  items_preview: MaxxOrderPreviewItem[]
  created_at: string | null
  updated_at: string | null
}

/** `GET /store/maxx/orders/:id` — the checkout payload plus the detail fields. */
export type MaxxCustomerOrderDetail = Omit<MaxxPublicOrder, 'dispatch_details'> & {
  status: MaxxOrderStatus | string
  fulfillment_stage: MaxxDeliveryStatus | string
  currency_code: string
  subtotal: number
  shipping_fee: number
  discount_amount: number
  total_amount: number
  item_count: number
  masked_phone: string | null
  shipping_address: {
    region: string
    township: string
    delivery_preference: string
    street: string | null
    ward: string | null
    bus_gate_name: string | null
    gate_branch: string | null
    receiver_name: string | null
    transport_company_id: string | null
  }
  dispatch_details: MaxxDispatchDetails | null
  timeline: MaxxTimelineEvent[]
}

/** `POST /store/maxx/orders/track` — phone number and address are redacted. */
export type MaxxTrackedOrder = {
  display_id: string
  order_status: MaxxOrderStatus | string
  status: MaxxOrderStatus | string
  fulfillment_stage: MaxxDeliveryStatus | string
  payment_status: MaxxPaymentStatus | string
  delivery_status: MaxxDeliveryStatus | string
  masked_phone: string | null
  destination_region: string
  destination_township: string
  currency_code: string
  total_mmk: number
  total_amount: number
  item_count: number
  items_preview: MaxxOrderPreviewItem[]
  dispatch_details: MaxxDispatchDetails | null
  timeline: MaxxTimelineEvent[]
  created_at: string | null
  updated_at: string | null
}

/** `GET /store/maxx/motorcycle-models`. */
export type MaxxMotorcycleModel = {
  id: string
  brand_id: string
  brand_name: string | null
  brand_slug: string | null
  name: string
  name_my: string | null
  name_en: string | null
  slug: string | null
  model_year: number | null
  year_from: number | null
  year_to: number | null
  engine_cc: number | null
  trim: string | null
  variant: string | null
  is_active: boolean
}

/** `GET /store/maxx/compatibility` row (already joined with brand + model names). */
export type MaxxCompatibility = {
  id: string
  product_id: string
  variant_id: string | null
  brand_id: string
  brand_name: string | null
  model_id: string | null
  model_name: string | null
  motorcycle_model_id: string | null
  motorcycle_model_name: string | null
  year_from: number | null
  year_to: number | null
  variant: string | null
  is_guaranteed: boolean
  verification_code: 'guaranteed' | 'confirm_with_shop'
  verification_label: string
  notes: string | null
}

/** `GET /store/orders/:id/viber-handoff`. */
export type ViberHandoff = {
  order_id: string
  copyable_text: string
  viber_enabled: boolean
  viber_deep_link: string | null
  support_phone: string | null
  support_hours: string
  support_timezone: string
  is_open: boolean
  fallback_message: string
}

/** A product as the storefront renders it (mapped from the Medusa store product). */
export type ProductVariantView = {
  id: string
  title: string
  sku: string | null
  price: number
  originalPrice: number | null
  inventoryQuantity: number | null
  optionValues: Record<string, string>
}

export type ProductOptionView = {
  id: string
  title: string
  values: string[]
}

export type ProductView = {
  id: string
  title: string
  titleMy: string | null
  handle: string | null
  description: string | null
  brand: string
  categoryId: string | null
  categoryName: string | null
  price: number
  originalPrice: number | null
  currencyCode: string
  thumbnail: string | null
  images: string[]
  variants: ProductVariantView[]
  options: ProductOptionView[]
  sku: string | null
  inStock: boolean
  inventoryQuantity: number | null
  isBestSeller: boolean
  createdAt: string | null
  tags: string[]
  compatibility?: { type: 'matched' | 'universal'; is_guaranteed: boolean } | null
}

export type CategoryView = {
  id: string
  name: string
  handle: string | null
  parentId: string | null
}

/** A cart line enriched with catalog data (cart itself only carries ids + prices). */
export type CartLineView = {
  id: string
  variantId: string | null
  productId: string | null
  title: string
  productTitle: string
  variantTitle: string | null
  sku: string | null
  thumbnail: string | null
  handle: string | null
  quantity: number
  unitPrice: number
  lineTotal: number
  inventoryQuantity: number | null
}
