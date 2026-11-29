const baseUrl = (import.meta.env.VITE_MEDUSA_BACKEND_URL || 'http://localhost:9000').replace(/\/$/, '')
const publishableKey = import.meta.env.VITE_MEDUSA_PUBLISHABLE_KEY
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
  const error = new Error(body?.message || `Medusa ${response.status}`) as Error & { code?: string }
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

async function storePost<T>(path: string, body: unknown, token?: string): Promise<T> {
  const response = await fetch(`${baseUrl}${path}`, {
    method: 'POST',
    headers: storeHeaders({ 'Content-Type': 'application/json', ...(token ? { authorization: `Bearer ${token}` } : {}) }),
    body: JSON.stringify(body),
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

export const getProductCompatibility = (query: { model_id?: string; brand_id?: string }) => {
  const params = new URLSearchParams()
  if (query.model_id) params.set('model_id', query.model_id)
  if (query.brand_id) params.set('brand_id', query.brand_id)
  return storeGet<{ compatibilities: Array<Record<string, unknown>> }>(`/store/maxx/compatibility?${params}`)
}

export const getQuantityPriceTier = (variantId: string, quantity: number) => {
  const params = new URLSearchParams({ variant_id: variantId, quantity: String(quantity) })
  return storeGet<{ tier_applied: boolean; unit_price_mmk: number | null; tier: Record<string, unknown> | null }>(`/store/maxx/pricing?${params}`)
}

export const getViberHandoff = (orderId: string) =>
  storeGet<Record<string, unknown>>(`/store/orders/${encodeURIComponent(orderId)}/viber-handoff`)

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

export type MaxxCart = {
  id: string
  region_id?: string
  email?: string | null
  currency_code?: string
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

