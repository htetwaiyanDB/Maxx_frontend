import type {
  MaxxPublicOrder,
  MaxxCompatibility,
  MaxxCustomerOrderDetail,
  MaxxMotorcycleModel,
  MaxxOrderSummary,
  MaxxTrackedOrder,
  ViberHandoff,
  DeliveryPreference,
} from '../types/maxx'

const baseUrl = (import.meta.env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')
const publishableKey = import.meta.env.VITE_MEDUSA_PUBLISHABLE_KEY

/**
 * Non-null when the build itself is broken (missing env values), which is the
 * usual cause of "products do not load" on a deployed site: Vite inlines the
 * VITE_* values, so a missing backend URL falls back to http://localhost:9000
 * in the shipped bundle and every /store call dies with ERR_CONNECTION_REFUSED.
 * The catalog error card prints this so the cause is visible without DevTools.
 */
export const backendConfigProblem: string | null = (() => {
  if (/^(https?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseUrl)) {
    return `Backend URL is ${baseUrl}. Set VITE_MEDUSA_BACKEND_URL and redeploy.`
  }
  if (!publishableKey || publishableKey === 'pk_...' || publishableKey === 'undefined') {
    return 'VITE_MEDUSA_PUBLISHABLE_KEY is missing. Set it and redeploy.'
  }
  return null
})()

if (import.meta.env.PROD && backendConfigProblem) {
  console.error(`[maxx] ${backendConfigProblem} Requests go to ${baseUrl}.`)
}

const AUTH_TOKEN_STORAGE_KEY = 'maxx.customer.token'
const MYANMAR_DIGITS = '၀၁၂၃၄၅၆၇၈၉'

function storeHeaders(extra: Record<string, string> = {}): Record<string, string> {
  if (!publishableKey || publishableKey === 'pk_...') {
    throw new Error('Set VITE_MEDUSA_PUBLISHABLE_KEY in the frontend .env file.')
  }
  return { 'x-publishable-api-key': publishableKey, ...extra }
}

async function readError(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null
  // MaxX routes answer with `{ code }` only, core routes with `{ message }`.
  const error = new Error(body?.message || body?.code || `Medusa ${response.status}`) as Error & { code?: string }
  error.code = body?.code
  return error
}

async function storeGet<T>(path: string, token?: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    headers: storeHeaders(token ? { authorization: `Bearer ${token}` } : {}),
  })
  if (!response.ok) throw await readError(response)
  return response.json() as Promise<T>
}

async function storePost<T>(
  path: string,
  body: unknown,
  token?: string,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: storeHeaders({
      'Content-Type': 'application/json',
      ...(token ? { authorization: `Bearer ${token}` } : {}),
      ...extraHeaders,
    }),
    body: JSON.stringify(body),
  })
  if (!response.ok) throw await readError(response)
  return response.json() as Promise<T>
}

async function storeDelete<T>(path: string, token?: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'DELETE',
    headers: storeHeaders(token ? { authorization: `Bearer ${token}` } : {}),
  })
  if (!response.ok) throw await readError(response)
  return response.json() as Promise<T>
}


/**
 * Turns what people actually type in Myanmar into E.164: Myanmar digits to
 * ASCII, local `09...` numbers to `+959...`, and spaces/dashes removed.
 */
export function normalizeMyanmarPhone(phone: string): string {
  const ascii = Array.from(phone).map((character) => {
    const digit = MYANMAR_DIGITS.indexOf(character)
    return digit >= 0 ? String(digit) : character
  }).join('')
  const compact = ascii.replace(/[\s()-]/g, '')
  if (compact.startsWith('+')) return compact
  if (compact.startsWith('00959')) return `+959${compact.slice(5)}`
  if (compact.startsWith('09')) return `+959${compact.slice(2)}`
  if (compact.startsWith('959')) return `+${compact}`
  if (compact.startsWith('9') && compact.length >= 9) return `+95${compact}`
  return compact
}

export function saveAuthToken(token: string): void {
  try {
    window.localStorage.setItem(AUTH_TOKEN_STORAGE_KEY, token)
  } catch {
    // Private browsing can block storage; the token still works for this tab.
  }
}

export function getAuthToken(): string | null {
  try {
    return window.localStorage.getItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    return null
  }
}

export function clearAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    // Nothing to clean up when storage is blocked.
  }
}

export type MaxxOtpPurpose = 'login' | 'guest_order' | 'account_recovery'

export type MaxxPhoneOtpChallenge = {
  id: string
  phone_number: string
  purpose: MaxxOtpPurpose
  attempts: number
  max_attempts: number
  expires_at: string
}

export type MaxxPhoneOtpSendResponse = {
  challenge: MaxxPhoneOtpChallenge
  expires_in_seconds: number
  resend_after_seconds: number
}

export type MaxxPhoneOtpVerifyResponse = {
  verified: boolean
  challenge: { challenge_id: string; phone_number: string; purpose: MaxxOtpPurpose; verified_at: string }
  customer_id: string | null
  token: string | null
  token_type: 'Bearer' | null
  cart_transferred: boolean | null
}

export const requestPhoneOtpCode = (phone: string, purpose: MaxxOtpPurpose = 'login') =>
  storePost<MaxxPhoneOtpSendResponse>('/store/maxx/auth/otp/send', {
    phone: normalizeMyanmarPhone(phone),
    purpose,
  })

export const verifyPhoneOtpCode = (input: {
  challengeId: string
  phone: string
  code: string
  email?: string
  cartId?: string
}) =>
  storePost<MaxxPhoneOtpVerifyResponse>('/store/maxx/auth/otp/verify', {
    challenge_id: input.challengeId,
    phone: normalizeMyanmarPhone(input.phone),
    code: input.code.trim(),
    email: input.email,
    cart_id: input.cartId,
  })

export const getCurrentCustomer = (token: string) =>
  storeGet<{ customer: { id: string; email: string | null; phone: string | null; first_name: string | null } }>(
    '/store/customers/me',
    token,
  )

export type MaxxBrand = { id: string; name: string; slug?: string; name_my?: string; name_en?: string }
export const getMotorcycleBrands = () => storeGet<{ brands: MaxxBrand[] }>('/store/maxx/brands')

/**
 * Brand -> model picker (B4). Only active models are returned; `q` matches the
 * model name in either script as well as the brand name.
 */
export const getMotorcycleModels = (query: { brand_id?: string; q?: string } = {}) => {
  const params = new URLSearchParams()
  if (query.brand_id) params.set('brand_id', query.brand_id)
  if (query.q?.trim()) params.set('q', query.q.trim())
  const search = params.toString()
  return storeGet<{ models: MaxxMotorcycleModel[]; count: number }>(
    `/store/maxx/motorcycle-models${search ? `?${search}` : ''}`,
  )
}

/**
 * Product fitment (B5). `product_id` answers "which motorcycles does this product
 * fit"; `model_id`/`brand_id` answer "which products fit my motorcycle".
 */
export const getProductCompatibility = (query: {
  product_id?: string
  variant_id?: string
  model_id?: string
  brand_id?: string
}) => {
  const params = new URLSearchParams()
  if (query.product_id) params.set('product_id', query.product_id)
  if (query.variant_id) params.set('variant_id', query.variant_id)
  if (query.model_id) params.set('model_id', query.model_id)
  if (query.brand_id) params.set('brand_id', query.brand_id)
  return storeGet<{ compatibilities: MaxxCompatibility[]; count: number }>(
    `/store/maxx/compatibility?${params}`,
  )
}


export const getQuantityPriceTier = (variantId: string, quantity: number) => {
  const params = new URLSearchParams({ variant_id: variantId, quantity: String(quantity) })
  return storeGet<{ tier_applied: boolean; unit_price_mmk: number | null; tier: Record<string, unknown> | null }>(`/store/maxx/pricing?${params}`)
}

export const getViberHandoff = (orderId: string) =>
  storeGet<ViberHandoff>(`/store/orders/${encodeURIComponent(orderId)}/viber-handoff`)

/* ------------------------------------------------------------------ *
 * MaxX customer order reads (B1–B3)
 * ------------------------------------------------------------------ */

export type MaxxOrderListQuery = {
  limit?: number
  offset?: number
  /** Repeated values become `?status=a,b`; the backend validates every value. */
  status?: string[]
  token: string
}

/** `GET /store/maxx/orders` — only the signed-in customer's own orders. */
export const getMyMaxxOrders = ({ limit = 20, offset = 0, status, token }: MaxxOrderListQuery) => {
  const params = new URLSearchParams({ limit: String(limit), offset: String(offset) })
  if (status?.length) params.set('status', status.join(','))
  return storeGet<{ orders: MaxxOrderSummary[]; count: number; limit: number; offset: number }>(
    `/store/maxx/orders?${params}`,
    token,
  )
}

/** `GET /store/maxx/orders/:id` — accepts the internal id or the `MAXX-…` number. */
export const getMaxxOrderDetail = (identifier: string, token: string) =>
  storeGet<{ order: MaxxCustomerOrderDetail }>(
    `/store/maxx/orders/${encodeURIComponent(identifier)}`,
    token,
  ).then((result) => result.order)

/**
 * `POST /store/maxx/orders/track` — the order number plus the checkout phone
 * number are the only credentials. A wrong number and an unknown order both
 * answer `ORDER_NOT_FOUND`, so the UI must not distinguish them.
 */
export const trackMaxxOrder = (input: { displayId: string; phone: string }) =>
  storePost<{ order: MaxxTrackedOrder }>('/store/maxx/orders/track', {
    display_id: input.displayId.trim().toUpperCase(),
    phone_number: normalizeMyanmarPhone(input.phone),
  }).then((result) => result.order)


type CustomerAuthResponse = Record<string, unknown>

async function customerAuth(path: string, email: string, password: string): Promise<CustomerAuthResponse> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password }),
  })
  if (response.ok) return response.json() as Promise<CustomerAuthResponse>

  const body = await response.json().catch(() => null) as { message?: string } | null
  throw new Error(body?.message || 'Could not sign in. Check your email and password.')
}

export const signInCustomer = (email: string, password: string) =>
  customerAuth('/auth/customer/emailpass', email, password)

export const registerCustomer = (email: string, password: string) =>
  customerAuth('/auth/customer/emailpass/register', email, password)

export type MaxxRegion = {
  id: string
  name: string
  currency_code: string
  countries?: Array<{ iso_2: string }>
}

/** The single MMK region the storefront sells in. */
export async function getStoreRegion(): Promise<MaxxRegion> {
  const { regions = [] } = await storeGet<{ regions?: MaxxRegion[] }>('/store/regions')
  const region = regions.find((item) => item.currency_code?.toLowerCase() === 'mmk')
  if (!region) throw new Error('No MMK region is available in Medusa.')
  return region
}

export type MaxxCartItem = {
  id: string
  title?: string
  product_title?: string | null
  product_handle?: string | null
  variant_title?: string | null
  variant_id?: string | null
  product_id?: string | null
  quantity: number
  unit_price: number
  total?: number
  subtotal?: number
  thumbnail?: string | null
}

export type MaxxCart = {
  id: string
  region_id?: string
  email?: string | null
  currency_code?: string
  customer_id?: string | null
  completed_at?: string | null
  items?: MaxxCartItem[]
  metadata?: Record<string, unknown> | null
  item_subtotal?: number
  item_total?: number
  subtotal?: number
  shipping_total?: number
  tax_total?: number
  discount_total?: number
  total?: number
  shipping_methods?: Array<{ id: string; name?: string; amount?: number }>
  payment_collection?: { id: string } | null
}


export type MaxxShippingOption = {
  id: string
  name: string
  price_type?: string
  amount?: number | null
  calculated_price?: { calculated_amount?: number | null } | null
}

export type MaxxPaymentProvider = { id: string }

export type MaxxOrder = {
  id: string
  display_id?: number
  email?: string | null
  total?: number
  currency_code?: string
}

export type MaxxCheckoutAddress = {
  first_name: string
  last_name?: string
  address_1: string
  city: string
  postal_code?: string
  country_code: string
  phone?: string
}

export const createCart = (regionId: string, token?: string) =>
  storePost<{ cart: MaxxCart }>('/store/carts', { region_id: regionId }, token).then((result) => result.cart)

export const addCartLineItem = (cartId: string, variantId: string, quantity: number, token?: string) =>
  storePost<{ cart: MaxxCart }>(
    `/store/carts/${encodeURIComponent(cartId)}/line-items`,
    { variant_id: variantId, quantity },
    token,
  ).then((result) => result.cart)

export const updateCart = (
  cartId: string,
  body: {
    email?: string
    shipping_address?: MaxxCheckoutAddress
    billing_address?: MaxxCheckoutAddress
  },
  token?: string,
) =>
  storePost<{ cart: MaxxCart }>(`/store/carts/${encodeURIComponent(cartId)}`, body, token).then((result) => result.cart)

export const getCartShippingOptions = (cartId: string) =>
  storeGet<{ shipping_options?: MaxxShippingOption[] }>(
    `/store/shipping-options?cart_id=${encodeURIComponent(cartId)}`,
  ).then((result) => result.shipping_options ?? [])

/**
 * Adds the chosen delivery option. Medusa replaces any existing method for the
 * same shipping profile, so calling this again after editing the address is safe.
 */
export const setCartShippingMethod = (cartId: string, optionId: string, token?: string) =>
  storePost<{ cart: MaxxCart }>(
    `/store/carts/${encodeURIComponent(cartId)}/shipping-methods`,
    { option_id: optionId },
    token,
  ).then((result) => result.cart)

export const getPaymentProviders = (regionId: string) =>
  storeGet<{ payment_providers?: MaxxPaymentProvider[] }>(
    `/store/payment-providers?region_id=${encodeURIComponent(regionId)}`,
  ).then((result) => result.payment_providers ?? [])

export async function initCartPaymentSession(cartId: string, providerId: string, token?: string): Promise<void> {
  let collectionId: string | undefined

  try {
    const { payment_collection } = await storePost<{ payment_collection: { id: string } }>(
      '/store/payment-collections',
      { cart_id: cartId },
      token,
    )
    collectionId = payment_collection.id
  } catch (error) {
    // Going back in checkout reuses the cart, which already owns a collection.
    const { cart } = await storeGet<{ cart: MaxxCart }>(`/store/carts/${encodeURIComponent(cartId)}`, token)
    collectionId = cart.payment_collection?.id
    if (!collectionId) throw error
  }

  await storePost(
    `/store/payment-collections/${encodeURIComponent(collectionId)}/payment-sessions`,
    { provider_id: providerId },
    token,
  )
}

export type MaxxCompleteCartResult =
  | { type: 'order'; order: MaxxOrder; error?: undefined }
  | { type: 'cart'; cart: MaxxCart; error?: { message?: string; type?: string } }

export const completeCart = (cartId: string, token?: string) =>
  storePost<MaxxCompleteCartResult>(`/store/carts/${encodeURIComponent(cartId)}/complete`, {}, token)

/* ------------------------------------------------------------------ *
 * Catalog
 * ------------------------------------------------------------------ */

export type StoreProductImage = { id?: string; url: string }

export type StoreVariantOption = {
  id?: string
  value: string
  option_id?: string
  option?: { id: string; title?: string } | null
}

export type StoreProductVariant = {
  id: string
  title?: string | null
  sku?: string | null
  inventory_quantity?: number
  manage_inventory?: boolean
  allow_backorder?: boolean
  options?: StoreVariantOption[]
  calculated_price?: {
    calculated_amount?: number | null
    original_amount?: number | null
    currency_code?: string | null
  } | null
  prices?: Array<{ amount: number; currency_code?: string | null }>
}

export type StoreProductOption = {
  id: string
  title: string
  values?: Array<{ value: string } | string>
}

export type StoreProductCategory = {
  id: string
  name: string
  handle?: string | null
  parent_category_id?: string | null
}

export type StoreProduct = {
  id: string
  title: string
  handle?: string | null
  subtitle?: string | null
  description?: string | null
  thumbnail?: string | null
  images?: StoreProductImage[]
  categories?: StoreProductCategory[]
  collection?: { id?: string; title?: string } | null
  type?: { id?: string; value?: string } | null
  options?: StoreProductOption[]
  variants?: StoreProductVariant[]
  tags?: Array<{ id?: string; value?: string }>
  metadata?: Record<string, unknown> | null
  created_at?: string | null
  status?: string
}

/**
 * The first field set is what the storefront needs (stock, SKU, options).
 * Medusa rejects unknown `+field` selectors, so a 400 falls back to the older,
 * smaller field set that the previous storefront used successfully.
 *
 * `categories` and `images` need `*`, not `+`: `+categories` is accepted but
 * resolves to an empty list, which is how every product reached the UI without
 * its category or photo. `*` selects the relation itself (with `url`), so the
 * product card has something to render and the brand/category line is filled in.
 */
const PRODUCT_FIELDS =
  '*variants.calculated_price,+variants.inventory_quantity,+variants.sku,+variants.options,+metadata,+tags,*categories,*images,+options'
const PRODUCT_FIELDS_FALLBACK = '*variants.calculated_price,+variants.inventory_quantity,+metadata,+tags'

async function getProductsWithFields<T>(path: string): Promise<T> {
  try {
    return await storeGet<T>(path)
  } catch (error) {
    // Network failures are not retried; anything else (unknown `+field` selector,
    // 400 from field validation) falls back to the smaller field set.
    if (error instanceof TypeError) throw error
    const url = new URL(path, 'http://fields.local')
    url.searchParams.set('fields', PRODUCT_FIELDS_FALLBACK)
    return storeGet<T>(`${url.pathname}${url.search}`)
  }
}

export async function getStoreProducts(params: {
  limit?: number
  offset?: number
  q?: string
  categoryId?: string
  order?: string
  regionId?: string
}): Promise<{ products: StoreProduct[]; count: number }> {
  const search = new URLSearchParams({ limit: String(params.limit ?? 100), offset: String(params.offset ?? 0) })
  if (params.q?.trim()) search.set('q', params.q.trim())
  if (params.categoryId) search.append('category_id', params.categoryId)
  if (params.order) search.set('order', params.order)
  if (params.regionId) search.set('region_id', params.regionId)
  search.set('fields', PRODUCT_FIELDS)
  const result = await getProductsWithFields<{ products?: StoreProduct[]; count?: number }>(
    `/store/products?${search}`,
  )
  return { products: result.products ?? [], count: Number(result.count ?? result.products?.length ?? 0) }
}

export async function getStoreProduct(id: string, regionId?: string): Promise<StoreProduct | null> {
  const search = new URLSearchParams({ fields: PRODUCT_FIELDS })
  if (regionId) search.set('region_id', regionId)
  try {
    const { product } = await getProductsWithFields<{ product: StoreProduct }>(
      `/store/products/${encodeURIComponent(id)}?${search}`,
    )
    return product ?? null
  } catch (error) {
    if (errorCodeOf(error) === 'NOT_FOUND') return null
    throw error
  }
}

export async function getStoreProductsByIds(ids: string[], regionId?: string): Promise<StoreProduct[]> {
  if (!ids.length) return []
  const search = new URLSearchParams({ limit: String(Math.min(ids.length, 100)) })
  for (const id of ids.slice(0, 100)) search.append('id[]', id)
  if (regionId) search.set('region_id', regionId)
  search.set('fields', PRODUCT_FIELDS)
  const result = await getProductsWithFields<{ products?: StoreProduct[] }>(`/store/products?${search}`)
  return result.products ?? []
}

export async function getStoreCategories(): Promise<StoreProductCategory[]> {
  const result = await storeGet<{ product_categories?: StoreProductCategory[] }>(
    '/store/product-categories?limit=200',
  )
  return result.product_categories ?? []
}

function errorCodeOf(error: unknown): string {
  return (error as { code?: string } | null)?.code ?? ''
}

/* ------------------------------------------------------------------ *
 * Cart (guest cart lives in Medusa; only the id is stored locally)
 * ------------------------------------------------------------------ */

export const getCart = (cartId: string, token?: string) =>
  storeGet<{ cart: MaxxCart }>(`/store/carts/${encodeURIComponent(cartId)}`, token).then((result) => result.cart)

export const updateCartLineItem = (cartId: string, itemId: string, quantity: number, token?: string) =>
  storePost<{ cart: MaxxCart }>(
    `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(itemId)}`,
    { quantity },
    token,
  ).then((result) => result.cart)

export const deleteCartLineItem = (cartId: string, itemId: string, token?: string) =>
  storeDelete<{ id: string; object?: string; deleted?: boolean }>(
    `/store/carts/${encodeURIComponent(cartId)}/line-items/${encodeURIComponent(itemId)}`,
    token,
  )

/* ------------------------------------------------------------------ *
 * MaxX order workflow (`POST /store/maxx/checkout`)
 * ------------------------------------------------------------------ */

export type CreateMaxxOrderInput = {
  cartId: string
  idempotencyKey: string
  customerName: string
  phoneNumber: string
  region: string
  township: string
  deliveryPreference: DeliveryPreference
  voucherCode?: string
  note?: string
}

/**
 * Creates the order through the MaxX workflow. The idempotency key is sent both
 * as a header and in the body: the route accepts either, and a retry with the
 * same key replays the first order instead of creating a second one.
 */
export const createMaxxOrder = (input: CreateMaxxOrderInput, token: string) =>
  storePost<{ order: MaxxPublicOrder; replayed: boolean }>(
    '/store/maxx/checkout',
    {
      cart_id: input.cartId,
      idempotency_key: input.idempotencyKey,
      customer_name: input.customerName,
      phone_number: input.phoneNumber,
      region: input.region,
      township: input.township,
      delivery_preference: input.deliveryPreference,
      ...(input.voucherCode ? { voucher_code: input.voucherCode } : {}),
      ...(input.note ? { note: input.note } : {}),
    },
    token,
    { 'x-idempotency-key': input.idempotencyKey },
  )

export type AfterSalesCaseInput = {
  caseType: 'wrong_item' | 'damaged_item' | 'missing_item' | 'undelivered' | 'return_request'
  itemReferences?: string
  notes?: string
  photoUrls?: string[]
}

export const submitAfterSalesCase = (orderId: string, input: AfterSalesCaseInput, token: string) =>
  storePost<{ after_sales_case: Record<string, unknown> }>(
    `/store/orders/${encodeURIComponent(orderId)}/after-sales`,
    {
      case_type: input.caseType,
      ...(input.itemReferences ? { item_references: input.itemReferences } : {}),
      ...(input.notes ? { notes: input.notes } : {}),
      ...(input.photoUrls?.length ? { photo_urls: input.photoUrls } : {}),
    },
    token,
  )

export const cancelMaxxOrder = (orderId: string, token: string) =>
  storePost<{ order: MaxxPublicOrder }>(`/store/orders/${encodeURIComponent(orderId)}/cancel`, {}, token).then(
    (result) => result.order,
  )



