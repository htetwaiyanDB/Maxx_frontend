import type { Language } from '../i18n'

/**
 * Backend `code` values mapped to customer-facing text.
 *
 * OTP codes come from `modules/maxx/otp` + `verify-phone-otp`, order codes from
 * `modules/maxx/checkout` and `routes/store/maxx/checkout`, after-sales codes
 * from `routes/store/orders/[order_id]/after-sales`. Codes the API returns
 * without a message are listed here so nothing raw ever reaches a customer.
 */
const messagesMy: Record<string, string> = {
    OTP_RESEND_COOLDOWN: 'ကုဒ်အသစ် တောင်းရန် ခဏစောင့်ပါ။',
    OTP_TOO_MANY_REQUESTS: 'တစ်နာရီအတွင်း ကုဒ် အများဆုံး တောင်းပြီးပါပြီ။ နောက်မှ ထပ်စမ်းပါ။',
    OTP_TOO_MANY_ATTEMPTS: 'မှားယွင်း စမ်းသပ်မှု များလွန်းပါသည်။ ကုဒ်အသစ် တောင်းပါ။',
    OTP_EXPIRED: 'ကုဒ် သက်တမ်းကုန်သွားပါပြီ။ ကုဒ်အသစ် တောင်းပါ။',
    OTP_ALREADY_VERIFIED: 'ဤကုဒ်ကို အသုံးပြုပြီးပါပြီ။ ကုဒ်အသစ် တောင်းပါ။',
    OTP_INVALID_CODE: 'ကုဒ် မမှန်ပါ။ ပြန်စစ်ပြီး ထပ်စမ်းပါ။',
    OTP_CHALLENGE_ID_REQUIRED: 'ကုဒ် တောင်းယူပြီးမှ အတည်ပြုပါ။',
    INVALID_OTP_CODE: 'ဂဏန်း ၄ လုံးမှ ၁၀ လုံးအတွင်း ကုဒ် ထည့်ပါ။',
    INVALID_OTP_PURPOSE: 'အတည်ပြုမှု အမျိုးအစား မမှန်ပါ။',
    INVALID_PHONE_NUMBER: 'ဖုန်းနံပါတ် ပုံစံ မမှန်ပါ။ ဥပမာ ၀၉ ၁၂၃ ၄၅၆ ၇၈၉',
    INVALID_EMAIL: 'အီးမေးလ် ပုံစံ မမှန်ပါ။',
    SMS_OTP_NOT_CONFIGURED: 'SMS ပို့ခြင်း မဖွင့်ရသေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    OTP_PROVIDER_UNAVAILABLE: 'SMS ပို့ခြင်း ခေတ္တမရပါ။ ခဏနေမှ ထပ်စမ်းပါ။',
    OTP_PROVIDER_ERROR: 'SMS ပို့ခြင်း မအောင်မြင်ပါ။ ထပ်စမ်းပါ။',
    OTP_COUNTRY_NOT_SUPPORTED: 'လက်ရှိတွင် ဤနိုင်ငံ၏ ဖုန်းနံပါတ်များသို့ SMS ကုဒ် မပို့ရသေးပါ။',
    OTP_RECIPIENT_NOT_VERIFIED: 'ဤဖုန်းနံပါတ်သို့ ကုဒ် မပို့နိုင်သေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    CUSTOMER_AUTH_REQUIRED: 'အော်ဒါတင်ရန် ဖုန်းနံပါတ်ကို အတည်ပြုပါ။',
    PHONE_VERIFICATION_REQUIRED: 'ဖုန်းနံပါတ် အတည်ပြုမှု သက်တမ်းကုန်သွားပါပြီ။ ကုဒ်အသစ် တောင်းပါ။',
    PHONE_NUMBER_NOT_VERIFIED: 'အတည်ပြုထားသော ဖုန်းနံပါတ်ဖြင့်သာ အော်ဒါတင်နိုင်ပါသည်။',
    MAXX_IDEMPOTENCY_KEY_REQUIRED: 'အော်ဒါတင်မှု မမှန်ကန်ပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်စမ်းပါ။',
    MAXX_INVALID_IDEMPOTENCY_KEY: 'အော်ဒါတင်မှု မမှန်ကန်ပါ။ စာမျက်နှာကို ပြန်ဖွင့်ပြီး ထပ်စမ်းပါ။',
    MAXX_CUSTOMER_NAME_REQUIRED: 'အမည် သို့မဟုတ် ဆိုင်အမည် ထည့်ပါ။',
    MAXX_REGION_REQUIRED: 'တိုင်းဒေသကြီး / ပြည်နယ် ရွေးပါ။',
    MAXX_TOWNSHIP_REQUIRED: 'မြို့နယ် ထည့်ပါ။',
    MAXX_DELIVERY_PREFERENCE_REQUIRED: 'ပို့ဆောင်မှု နည်းလမ်း ရွေးပါ။',
    MAXX_INVALID_DELIVERY_PREFERENCE: 'ပို့ဆောင်မှု နည်းလမ်း မမှန်ပါ။',
    MAXX_PHONE_NUMBER_REQUIRED: 'ဖုန်းနံပါတ် ထည့်ပါ။',
    MAXX_CART_EMPTY: 'ဈေးခြင်းထဲတွင် ပစ္စည်း မရှိပါ။',
    MAXX_CART_ID_REQUIRED: 'ဈေးခြင်း အချက်အလက် မမှန်ကန်ပါ။ ပစ္စည်း ပြန်ထည့်ပါ။',
    MAXX_CART_NOT_FOUND: 'ဈေးခြင်း သက်တမ်းကုန်သွားပါပြီ။ ပစ္စည်း ပြန်ထည့်ပြီး ထပ်စမ်းပါ။',
    MAXX_CART_ALREADY_COMPLETED: 'ဤဈေးခြင်းဖြင့် အော်ဒါ တင်ပြီးဖြစ်ပါသည်။',
    MAXX_CART_CURRENCY_NOT_SUPPORTED: 'ဤငွေကြေးဖြင့် အော်ဒါတင်၍ မရပါ။',
    MAXX_CART_OWNERSHIP_MISMATCH: 'ဤဈေးခြင်းသည် အခြားအကောင့်နှင့် ချိတ်ဆက်ထားပါသည်။ ပစ္စည်း ပြန်ထည့်ပါ။',
    MAXX_INVALID_CART_ITEM_QUANTITY: 'အရေအတွက် မမှန်ပါ။',
    MAXX_INVALID_CART_ITEM_PRICE: 'ပစ္စည်းဈေးနှုန်း မမှန်ပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    MAXX_INVALID_NOTE: 'မှတ်ချက် ရှည်လွန်းပါသည်။',
    MAXX_INVALID_ORDER_SUBTOTAL: 'ဈေးနှုန်း တွက်ချက်မှု မမှန်ပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    MAXX_INVALID_ORDER_DISCOUNT: 'လျှော့ဈေး တွက်ချက်မှု မမှန်ပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    VOUCHER_NOT_FOUND: 'ဤဘောက်ချာ မတွေ့ပါ။',
    VOUCHER_DISABLED: 'ဤဘောက်ချာကို လောလောဆယ် အသုံးမပြုနိုင်ပါ။',
    VOUCHER_NOT_STARTED: 'ဤဘောက်ချာကို အသုံးပြုနိုင်သည့်အချိန် မရောက်သေးပါ။',
    VOUCHER_EXPIRED: 'ဤဘောက်ချာ သက်တမ်းကုန်သွားပါပြီ။',
    VOUCHER_MINIMUM_NOT_MET: 'ဤဘောက်ချာအတွက် အနည်းဆုံး ဝယ်ယူရမည့်ငွေပမာဏ မပြည့်သေးပါ။',
    VOUCHER_USAGE_LIMIT_REACHED: 'ဤဘောက်ချာကို အသုံးပြုခွင့် ကုန်ဆုံးသွားပါပြီ။',
    VOUCHER_CUSTOMER_LIMIT_REACHED: 'ဤဘောက်ချာကို သင်အသုံးပြုခွင့် ကုန်ဆုံးသွားပါပြီ။',
    MAXX_VOUCHER_NOT_ELIGIBLE: 'ဤဘောက်ချာသည် ဈေးခြင်းထဲရှိ ပစ္စည်းများအတွက် အကျုံးမဝင်ပါ။',
    ORDER_NOT_FOUND: 'အော်ဒါ မတွေ့ပါ။',
    ORDER_CANNOT_BE_CANCELLED: 'ဤအော်ဒါကို ယခု ပယ်ဖျက်၍ မရပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
    INVALID_AFTER_SALES_TYPE: 'တင်ပြမှု အမျိုးအစား မမှန်ပါ။',
    INVALID_PHOTO_URLS: 'ဓာတ်ပုံ လင့်ခ် မမှန်ပါ။',
    MODEL_OR_BRAND_REQUIRED: 'ဆိုင်ကယ်အမှတ်တံဆိပ် သို့မဟုတ် မော်ဒယ် ရွေးပါ။',
    INVALID_PRICING_QUERY: 'အရေအတွက် မမှန်ပါ။',
    INVALID_LIMIT: 'တောင်းဆိုမှု ပမာဏ မမှန်ပါ။',
    INVALID_OFFSET: 'တောင်းဆိုမှု နေရာ မမှန်ပါ။',
    INVALID_ORDER_STATUS_FILTER: 'အော်ဒါ အခြေအနေ စစ်ထုတ်မှု မမှန်ပါ။',
    ORDER_ID_REQUIRED: 'အော်ဒါနံပါတ် ထည့်ပါ။',
    DISPLAY_ID_AND_PHONE_REQUIRED: 'အော်ဒါနံပါတ်နှင့် ဖုန်းနံပါတ် ထည့်ပါ။',
    MOTORCYCLE_BRAND_NOT_FOUND: 'ဆိုင်ကယ် အမှတ်တံဆိပ် မတွေ့ပါ။',
    INVALID_MODEL_ACTIVE_FILTER: 'မော်ဒယ် စစ်ထုတ်မှု မမှန်ပါ။',
    AUTH_TOKEN_MISSING: 'အကောင့်ဖွင့်၍ မရပါ။ ကုဒ်အသစ် တောင်းပြီး ထပ်စမ်းပါ။',
    NETWORK: 'ဆာဗာနှင့် ချိတ်ဆက်၍ မရပါ။ အင်တာနက် စစ်ပြီး ထပ်စမ်းပါ။',
}

const messagesEn: Record<string, string> = {
  OTP_RESEND_COOLDOWN: 'A code was just sent. Wait a moment before requesting a new one.',
  OTP_TOO_MANY_REQUESTS: 'Too many codes requested in the last hour. Try again later.',
  OTP_TOO_MANY_ATTEMPTS: 'Too many incorrect codes. Request a new code.',
  OTP_EXPIRED: 'This code expired. Request a new code.',
  OTP_ALREADY_VERIFIED: 'This code was already used. Request a new code.',
  OTP_INVALID_CODE: 'That code is not correct. Check the SMS and try again.',
  OTP_CHALLENGE_ID_REQUIRED: 'Request a code before verifying.',
  INVALID_OTP_CODE: 'Enter the 4 to 10 digit code from the SMS.',
  INVALID_OTP_PURPOSE: 'That verification type is not valid.',
  INVALID_PHONE_NUMBER: 'That phone number is not valid. Example: 09 123 456 789',
  INVALID_EMAIL: 'That email address is not valid.',
  SMS_OTP_NOT_CONFIGURED: 'SMS sign-in is not enabled yet. Please contact the shop.',
  OTP_PROVIDER_UNAVAILABLE: 'The SMS provider is unavailable right now. Try again shortly.',
  OTP_PROVIDER_ERROR: 'The SMS could not be sent. Please try again.',
  OTP_COUNTRY_NOT_SUPPORTED: 'SMS codes cannot be sent to this country yet.',
  OTP_RECIPIENT_NOT_VERIFIED: 'This number is not allowed to receive codes yet.',
  CUSTOMER_AUTH_REQUIRED: 'Verify your phone number to place the order.',
  PHONE_VERIFICATION_REQUIRED: 'Your phone verification expired. Request a new code.',
  PHONE_NUMBER_NOT_VERIFIED: 'Orders can only be placed for the verified number.',
  MAXX_IDEMPOTENCY_KEY_REQUIRED: 'The checkout request was not valid. Reload and try again.',
  MAXX_INVALID_IDEMPOTENCY_KEY: 'The checkout request was not valid. Reload and try again.',
  MAXX_CUSTOMER_NAME_REQUIRED: 'Enter your name or shop name.',
  MAXX_REGION_REQUIRED: 'Choose a region or state.',
  MAXX_TOWNSHIP_REQUIRED: 'Enter your township.',
  MAXX_DELIVERY_PREFERENCE_REQUIRED: 'Choose a delivery method.',
  MAXX_INVALID_DELIVERY_PREFERENCE: 'That delivery method is not valid.',
  MAXX_PHONE_NUMBER_REQUIRED: 'Enter a phone number.',
  MAXX_CART_EMPTY: 'Your cart is empty.',
  MAXX_CART_ID_REQUIRED: 'The cart reference is missing. Add the products again.',
  MAXX_CART_NOT_FOUND: 'This cart expired. Add the products again.',
  MAXX_CART_ALREADY_COMPLETED: 'An order was already placed from this cart.',
  MAXX_CART_CURRENCY_NOT_SUPPORTED: 'This currency cannot be ordered.',
  MAXX_CART_OWNERSHIP_MISMATCH: 'This cart belongs to another account. Add the products again.',
  MAXX_INVALID_CART_ITEM_QUANTITY: 'That quantity is not valid.',
  MAXX_INVALID_CART_ITEM_PRICE: 'That item price is not valid. Please contact the shop.',
  MAXX_INVALID_NOTE: 'That note is too long.',
  MAXX_INVALID_ORDER_SUBTOTAL: 'The totals could not be verified. Please contact the shop.',
  MAXX_INVALID_ORDER_DISCOUNT: 'The discount could not be verified. Please contact the shop.',
  VOUCHER_NOT_FOUND: 'That voucher was not found.',
  VOUCHER_DISABLED: 'This voucher is not available right now.',
  VOUCHER_NOT_STARTED: 'This voucher is not active yet.',
  VOUCHER_EXPIRED: 'This voucher has expired.',
  VOUCHER_MINIMUM_NOT_MET: 'Your cart does not meet this voucher’s minimum amount.',
  VOUCHER_USAGE_LIMIT_REACHED: 'This voucher has reached its usage limit.',
  VOUCHER_CUSTOMER_LIMIT_REACHED: 'You have already used this voucher the maximum number of times.',
  MAXX_VOUCHER_NOT_ELIGIBLE: 'This voucher does not apply to the items in your cart.',
  ORDER_NOT_FOUND: 'Order not found.',
  ORDER_CANNOT_BE_CANCELLED: 'This order can no longer be cancelled. Please contact the shop.',
  INVALID_AFTER_SALES_TYPE: 'That request type is not valid.',
  INVALID_PHOTO_URLS: 'Those photo links are not valid.',
  MODEL_OR_BRAND_REQUIRED: 'Choose a motorcycle brand or model.',
  INVALID_PRICING_QUERY: 'That quantity is not valid.',
  INVALID_LIMIT: 'That page size is not valid.',
  INVALID_OFFSET: 'That page position is not valid.',
  INVALID_ORDER_STATUS_FILTER: 'That order-status filter is not valid.',
  ORDER_ID_REQUIRED: 'Enter the order number.',
  DISPLAY_ID_AND_PHONE_REQUIRED: 'Enter the order number and the phone number.',
  MOTORCYCLE_BRAND_NOT_FOUND: 'That motorcycle brand was not found.',
  INVALID_MODEL_ACTIVE_FILTER: 'That model filter is not valid.',
  AUTH_TOKEN_MISSING: 'The session could not be created. Request a new code and try again.',
  NETWORK: 'The server could not be reached. Check your connection and try again.',
}

const messages: Record<Language, Record<string, string>> = { my: messagesMy, en: messagesEn }

export type CodedError = { code?: string; message?: string; status?: number }

export function errorCode(error: unknown): string {
  const candidate = error as CodedError | null
  return candidate?.code || candidate?.message || ''
}

/** Localises any backend error without ever printing a raw `CODE_ONLY` string. */
export function describeError(error: unknown, language: Language, fallback: string): string {
  const candidate = error as CodedError | null
  const mapped = messages[language][candidate?.code ?? ''] ?? messages[language][candidate?.message ?? '']
  if (mapped) return mapped
  if (candidate?.status && candidate.status >= 500) return messages[language].NETWORK
  if (error instanceof TypeError) return messages[language].NETWORK
  const message = candidate?.message
  if (message && !/^[A-Z0-9_]+$/.test(message)) return message
  return fallback
}

