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

// In local Vite development, /store is forwarded by the dev server so the
// browser never has to make a cross-origin preflight request to Medusa.
const baseUrl = import.meta.env.DEV ? '' : (import.meta.env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')
const publishableKey = import.meta.env.NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY || import.meta.env.VITE_MEDUSA_PUBLISHABLE_KEY

/**
 * Non-null when the build itself is broken (missing env values), which is the
 * usual cause of "products do not load" on a deployed site: Vite inlines the
 * VITE_* values, so a missing backend URL falls back to http://localhost:9000
 * in the shipped bundle and every /store call dies with ERR_CONNECTION_REFUSED.
 * The catalog error card prints this so the cause is visible without DevTools.
 */
export const backendConfigProblem: string | null = (() => {
  if (!import.meta.env.DEV && /^(https?:\/\/)?(localhost|127\.0\.0\.1)(:|\/|$)/.test(baseUrl)) {
    return `Backend URL is ${baseUrl}. Set VITE_MEDUSA_BACKEND_URL and redeploy.`
  }
  if (!publishableKey || publishableKey === 'pk_...' || publishableKey === 'undefined') {
    return 'NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY or VITE_MEDUSA_PUBLISHABLE_KEY is missing. Set it and redeploy.'
  }
  return null
})()

if (import.meta.env.PROD && backendConfigProblem) {
  console.error(`[maxx] ${backendConfigProblem} Requests go to ${baseUrl}.`)
}

const AUTH_TOKEN_STORAGE_KEY = 'maxx.customer.token'
// A non-secret marker used by existing authenticated UI flows. The actual
// session is an HttpOnly cookie issued by Medusa and never exposed to JS.
export const CUSTOMER_SESSION = 'cookie-session'
let sessionActive = false
const MYANMAR_DIGITS = '၀၁၂၃၄၅၆၇၈၉'

function storeHeaders(extra: Record<string, string> = {}): Record<string, string> {
  if (!publishableKey || publishableKey === 'pk_...') {
    throw new Error('Set NEXT_PUBLIC_MEDUSA_PUBLISHABLE_KEY or VITE_MEDUSA_PUBLISHABLE_KEY in the frontend .env file.')
  }
  return { 'x-publishable-api-key': publishableKey, ...extra }
}

async function readError(response: Response): Promise<Error> {
  const body = (await response.json().catch(() => null)) as { code?: string; message?: string } | null
  // MaxX routes answer with `{ code }` only, core routes with `{ message }`.
  const error = new Error(body?.message || body?.code || `Medusa ${response.status}`) as Error & { code?: string; status?: number }
  error.code = body?.code
  error.status = response.status
  return error
}

async function storeGet<T>(path: string, token?: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    credentials: 'include',
    headers: storeHeaders(token && token !== CUSTOMER_SESSION ? { authorization: `Bearer ${token}` } : {}),
  })
  if (!response.ok) throw await readError(response)
  return response.json() as Promise<T>
}

export type MaxxCatalogOptions = {
  fallback?: boolean
  categories: Array<{ id: string; name: string; name_my: string | null; image_url: string | null; parent_category_id: string | null }>
  product_brands: string[]
  motorcycle_brands: Array<{
    id: string; name: string; name_my: string | null; name_en: string | null
    models: Array<{ id: string; name: string; name_my: string | null; name_en: string | null; model_year: number | null; variant: string | null }>
  }>
}

export type MaxxCatalogQuery = {
  q?: string; category_id?: string; product_brand?: string; motorcycle_brand?: string
  motorcycle_model?: string; model_year?: string; variant?: string
  min_price?: string; max_price?: string; in_stock?: string; discounted?: string
  sort?: string; limit?: string; offset?: string
}

export type MaxxCatalogProduct = StoreProduct & {
  product_brand: string | null
  min_price_mmk: number | null
  is_discounted: boolean
  in_stock: boolean
  compatibility: { type: 'matched' | 'universal'; is_guaranteed: boolean } | null
}

function catalogSearch(query: MaxxCatalogQuery = {}) {
  const params = new URLSearchParams()
  for (const [key, value] of Object.entries(query)) if (value) params.set(key, value)
  const channel = import.meta.env.VITE_MEDUSA_SALES_CHANNEL_ID
  if (channel) params.set('sales_channel_id', channel)
  return params.toString()
}

export const getMaxxCatalogOptions = async (): Promise<MaxxCatalogOptions> => {
  try {
    return await storeGet<MaxxCatalogOptions>(`/store/maxx/catalog/options?${catalogSearch()}`)
  } catch (error) {
    if ((error as { status?: number }).status !== 404) throw error
    const [categories, products, brands] = await Promise.all([
      getStoreCategories(), getStoreProducts({ limit: 100 }), getMotorcycleBrands(),
    ])
    const motorcycleBrands = await Promise.all(brands.brands.map(async (brand) => {
      const [response, fitments] = await Promise.all([
        getMotorcycleModels({ brand_id: brand.id }), getProductsByMotorcycle(brand.id, undefined, brand.name),
      ])
      return { id: brand.id, name: brand.name, name_my: brand.name_my ?? null, name_en: brand.name_en ?? null,
        count: fitments.count,
        models: response.models.map((model) => ({ id: model.id, name: model.name, name_my: model.name_my, name_en: model.name_en, model_year: model.model_year, variant: model.variant })) }
    }))
    return {
      categories: categories.map((item) => ({ id: item.id, name: item.name, name_my: null, image_url: null, parent_category_id: item.parent_category_id ?? null })),
      product_brands: [...new Set(products.products.map((item) => String(item.metadata?.product_brand || item.metadata?.brand || item.collection?.title || '')).filter(Boolean))].sort(),
      motorcycle_brands: motorcycleBrands.filter((item) => item.models.length > 0 && item.count > 0),
      fallback: true,
    }
  }
}

export const getMaxxCatalog = async (query: MaxxCatalogQuery) => {
  try {
    const result = await storeGet<{ products: MaxxCatalogProduct[]; count: number; limit: number; offset: number }>(
      `/store/maxx/catalog?${catalogSearch(query)}`,
    )
    const missingPrices = result.products.filter((product) =>
      !Number.isFinite(Number(product.min_price_mmk)) || Number(product.min_price_mmk) <= 0 ||
      !(product.variants ?? []).some((variant) => Number(variant.calculated_price?.calculated_amount) > 0),
    )
    if (!missingPrices.length) return result

    // Some deployed catalog responses omit price context. Medusa's product
    // endpoint calculates MMK prices when given the storefront region, so fill
    // the current page in one batch instead of showing a false 0 MMK price.
    const region = await getStoreRegion()
    const pricedProducts = await getStoreProductsByIds(missingPrices.map((product) => product.id), region.id)
    const pricedById = new Map(pricedProducts.map((product) => [product.id, product]))
    return { ...result, products: result.products.map((product) => {
      const priced = pricedById.get(product.id)
      if (!priced) return product
      const amounts = (priced.variants ?? [])
        .map((variant) => Number(variant.calculated_price?.calculated_amount ?? NaN))
        .filter((amount) => Number.isFinite(amount) && amount > 0)
      return {
        ...product,
        variants: priced.variants ?? product.variants,
        min_price_mmk: amounts.length ? Math.min(...amounts) : product.min_price_mmk,
      }
    }) }
  } catch (error) {
    if ((error as { status?: number }).status !== 404) throw error
    return getLegacyCatalog(query)
  }
}

async function getLegacyCatalog(query: MaxxCatalogQuery) {
  const region = await getStoreRegion()
  const products: StoreProduct[] = []
  for (let offset = 0; offset < 500; offset += 100) {
    const page = await getStoreProducts({ regionId: region.id, limit: 100, offset })
    products.push(...page.products)
    if (products.length >= page.count || !page.products.length) break
  }
  let matches: Array<MotorcycleProductMatch> | null = null
  if (query.motorcycle_brand) {
    const result = await getProductsByMotorcycle(query.motorcycle_brand, query.motorcycle_model || undefined)
    matches = result.products
  }
  const matchById = new Map(matches?.map((item) => [item.id, item]) ?? [])
  const text = (value: unknown) => String(value ?? '').toLocaleLowerCase()
  const filtered = products.filter((product) => {
    if (matches && !matchById.has(product.id)) return false
    if (query.category_id && !(product.categories ?? []).some((item) => item.id === query.category_id)) return false
    const brand = String(product.metadata?.product_brand || product.metadata?.brand || product.collection?.title || '')
    if (query.product_brand && text(brand) !== text(query.product_brand)) return false
    if (query.q) {
      const haystack = [product.title, product.subtitle, product.description, product.handle, brand,
        product.metadata?.name_my, product.metadata?.name_en,
        ...(Array.isArray(product.metadata?.search_keywords) ? product.metadata.search_keywords : []),
        ...(product.variants ?? []).map((variant) => variant.sku),
        ...(product.categories ?? []).map((item) => item.name)].map(text).join(' ')
      if (!haystack.includes(text(query.q))) return false
    }
    const amounts = (product.variants ?? []).map((variant) => Number(variant.calculated_price?.calculated_amount ?? variant.prices?.[0]?.amount ?? NaN)).filter(Number.isFinite)
    if (query.min_price && !amounts.some((amount) => amount >= Number(query.min_price) && (!query.max_price || amount <= Number(query.max_price)))) return false
    if (query.max_price && !query.min_price && !amounts.some((amount) => amount <= Number(query.max_price))) return false
    if (query.in_stock === 'true' && !(product.variants ?? []).some((variant) => variant.manage_inventory === false || Number(variant.inventory_quantity) > 0)) return false
    if (query.discounted === 'true' && !(product.variants ?? []).some((variant) => Number(variant.calculated_price?.original_amount ?? 0) > Number(variant.calculated_price?.calculated_amount ?? Infinity))) return false
    return true
  }).map((product): MaxxCatalogProduct => {
    const variants = product.variants ?? []
    const amounts = variants.map((variant) => Number(variant.calculated_price?.calculated_amount ?? variant.prices?.[0]?.amount ?? NaN)).filter(Number.isFinite)
    const match = matchById.get(product.id)
    return { ...product,
      product_brand: String(product.metadata?.product_brand || product.metadata?.brand || product.collection?.title || '') || null,
      min_price_mmk: amounts.length ? Math.min(...amounts) : null,
      is_discounted: variants.some((variant) => Number(variant.calculated_price?.original_amount ?? 0) > Number(variant.calculated_price?.calculated_amount ?? Infinity)),
      in_stock: variants.some((variant) => variant.manage_inventory === false || Number(variant.inventory_quantity) > 0),
      compatibility: matches ? { type: 'matched', is_guaranteed: match?.is_guaranteed === true } : null,
    }
  })
  if (query.sort === 'price_asc') filtered.sort((a, b) => (a.min_price_mmk ?? Infinity) - (b.min_price_mmk ?? Infinity))
  else if (query.sort === 'price_desc') filtered.sort((a, b) => (b.min_price_mmk ?? -Infinity) - (a.min_price_mmk ?? -Infinity))
  else filtered.sort((a, b) => text(b.created_at).localeCompare(text(a.created_at)))
  const offset = Number(query.offset ?? 0)
  const limit = Number(query.limit ?? 20)
  return { products: filtered.slice(offset, offset + limit), count: filtered.length, limit, offset }
}

async function storePost<T>(
  path: string,
  body: unknown,
  token?: string,
  extraHeaders: Record<string, string> = {},
): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    credentials: 'include',
    headers: storeHeaders({
      'Content-Type': 'application/json',
      ...(token && token !== CUSTOMER_SESSION ? { authorization: `Bearer ${token}` } : {}),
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
    credentials: 'include',
    headers: storeHeaders(token && token !== CUSTOMER_SESSION ? { authorization: `Bearer ${token}` } : {}),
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

export function clearLegacyAuthToken(): void {
  try {
    window.localStorage.removeItem(AUTH_TOKEN_STORAGE_KEY)
  } catch {
    // Nothing to clean up when storage is blocked.
  }
}

export function getAuthToken(): string | null {
  return sessionActive ? CUSTOMER_SESSION : null
}

export function markCustomerSession(active: boolean): void {
  sessionActive = active
}

export async function createCustomerSession(jwt: string): Promise<void> {
  const response = await fetch(`${baseUrl}/auth/session`, {
    method: 'POST',
    credentials: 'include',
    headers: { authorization: `Bearer ${jwt}` },
  })
  if (!response.ok) throw await readError(response)
  sessionActive = true
  clearLegacyAuthToken()
}

export async function endCustomerSession(): Promise<void> {
  const response = await fetch(`${baseUrl}/auth/session`, {
    method: 'DELETE',
    credentials: 'include',
  })
  if (!response.ok) throw await readError(response)
  sessionActive = false
  clearLegacyAuthToken()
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

export const getCurrentCustomer = (token?: string) =>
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

export type MotorcycleProductMatch = {
  id: string
  title: string
  handle: string | null
  thumbnail: string | null
  description: string | null
  is_guaranteed: boolean
}

export const getProductsByMotorcycle = (brandId: string, modelId?: string, brand?: string, model?: string) => {
  const params = new URLSearchParams({ brand_id: brandId, brand: brand || brandId })
  if (modelId) {
    params.set('model_id', modelId)
    params.set('model', model || modelId)
  }
  return storeGet<{ products: MotorcycleProductMatch[]; count: number }>(
    `/store/maxx/products-by-motorcycle?${params}`,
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

export type MaxxCartTaxBreakdown = {
  cart_id: string
  subtotal_mmk: number
  tax_total_mmk: number
  total_mmk: number
  rate_percent: number | null
}

export const getCartTaxBreakdown = (cartId: string, token?: string) =>
  storeGet<MaxxCartTaxBreakdown>(
    `/store/maxx/carts/${encodeURIComponent(cartId)}/tax-breakdown`,
    token,
  )

export type MaxxVoucherQuote = {
  valid: true
  requires_auth: boolean
  code: string
  subtotal_mmk: number
  discount_mmk: number
  total_mmk: number
}

export const quoteMaxxVoucher = (cartId: string, code: string, token?: string) =>
  storePost<MaxxVoucherQuote>('/store/maxx/vouchers/validate', { cart_id: cartId, code }, token)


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
  '*variants.calculated_price,+variants.inventory_quantity,+variants.manage_inventory,+variants.sku,+variants.options,+metadata,+tags,*categories,*images,+options'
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
  const products: StoreProduct[] = []
  for (let index = 0; index < ids.length; index += 100) {
    const batch = ids.slice(index, index + 100)
    const search = new URLSearchParams({ limit: String(batch.length) })
    for (const id of batch) search.append('id[]', id)
    if (regionId) search.set('region_id', regionId)
    search.set('fields', PRODUCT_FIELDS)
    const result = await getProductsWithFields<{ products?: StoreProduct[] }>(`/store/products?${search}`)
    products.push(...(result.products ?? []))
  }
  return products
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
  transportGateId?: string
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
      ...(input.transportGateId ? { transport_gate_id: input.transportGateId } : {}),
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




export const getMyWishlist = (token: string, offset = 0) =>
  storeGet<{ product_ids: string[]; count: number }>(`/store/maxx/wishlist?limit=100&offset=${offset}`, token)

export const saveWishlistProduct = (productId: string, token: string) =>
  storePost<{ product_id: string; saved: boolean }>('/store/maxx/wishlist', { product_id: productId }, token)

export const removeWishlistProduct = (productId: string, token: string) =>
  storeDelete<{ product_id: string; saved: boolean }>(`/store/maxx/wishlist/${encodeURIComponent(productId)}`, token)
export const getPublishedSiteContent = async <T>(key: string): Promise<{ content_my: T; content_en: T } | null> => {
  try {
    return await storeGet<{ content_my: T; content_en: T }>(`/store/maxx/content/${encodeURIComponent(key)}`)
  } catch (cause) {
    if ((cause as { status?: number }).status === 404) return null
    throw cause
  }
}
export type MaxxTransportGate = { id: string; code: string; company_name: string; gate_name: string; region: string; township: string | null }
export const getTransportGates = (region: string) =>
  storeGet<{ gates: MaxxTransportGate[]; count: number }>(`/store/maxx/transport-gates?region=${encodeURIComponent(region)}&limit=100`)
export const updateCurrentCustomer = (firstName: string, token: string) =>
  storePost<{ customer: { id: string; email: string | null; phone: string | null; first_name: string | null } }>(
    '/store/customers/me', { first_name: firstName }, token,
  )
export type MaxxAfterSalesCase = { id: string; case_type: string; status: string; notes: string | null; created_at: string; resolution: { decision?: string; note?: string } | null }
export const getAfterSalesCases = (orderId: string, token: string) =>
  storeGet<{ cases: MaxxAfterSalesCase[]; count: number }>(`/store/orders/${encodeURIComponent(orderId)}/after-sales?limit=30`, token)
export type MaxxProductAttribute = { key: string; label_my: string; label_en: string | null; value_my: string | null; value_en: string | null; value: { raw?: string | number | boolean } | null }
export const getProductAttributes = (productId: string) =>
  storeGet<{ fields: MaxxProductAttribute[] }>(`/store/maxx/products/${encodeURIComponent(productId)}/attributes`)
