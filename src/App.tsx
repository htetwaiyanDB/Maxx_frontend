import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft, ArrowRight, Bike, Check, ChevronDown, CreditCard, Droplets, Hand, HardHat, Headphones,
  HelpCircle, Lightbulb, LockKeyhole, Mail, MapPin, Menu, Minus, Package, PackageCheck,
  Plus, Search, Shield, ShoppingCart, Smartphone, SlidersHorizontal, Truck,
  UserRound, X, Zap,
} from 'lucide-react'
import { formatPrice, type Product } from './data/products'
import {
  addCartLineItem, clearAuthToken, completeCart, createCart, getAuthToken, getCartShippingOptions,
  getCurrentCustomer, getMotorcycleBrands, getPaymentProviders, getStoreRegion, initCartPaymentSession,
  requestPhoneOtpCode, saveAuthToken, setCartShippingMethod, updateCart, verifyPhoneOtpCode,
  type MaxxCart, type MaxxOrder, type MaxxPaymentProvider, type MaxxShippingOption,
} from './lib/maxx-api'
import { categoryLabels, productTranslations, translations, type Language } from './i18n'

const categories = [
  { label: 'Helmets & Protection', icon: HardHat },
  { label: 'Riding Apparel', icon: Hand },
  { label: 'Luggage & Storage', icon: Package },
  { label: 'Lighting & Electrical', icon: Lightbulb },
  { label: 'Phone & Tech', icon: Smartphone },
  { label: 'Security & Locks', icon: LockKeyhole },
  { label: 'Care & Maintenance', icon: Droplets },
  { label: 'Bike Styling', icon: Shield },
]

const inferProductCategory = (title: string) => {
  const name = title.toLowerCase()
  if (/helmet/.test(name)) return 'Helmets & Protection'
  if (/glove|jacket|vest|riding apparel/.test(name)) return 'Riding Apparel'
  if (/bag|pannier|pouch|top box|luggage/.test(name)) return 'Luggage & Storage'
  if (/led|headlight|tail light|lamp|electrical/.test(name)) return 'Lighting & Electrical'
  if (/phone|usb charger/.test(name)) return 'Phone & Tech'
  if (/lock|security|alarm/.test(name)) return 'Security & Locks'
  if (/mirror|grip|styling/.test(name)) return 'Bike Styling'
  if (/chain|tyre|tire|repair|tool|maintenance|lube/.test(name)) return 'Care & Maintenance'
  return ''
}

const benefits = [
  { title: 'Free Delivery', text: 'On website orders from 150,000 Ks*', icon: Truck },
  { title: 'Same-Day Delivery', text: 'Yangon downtown · order by 9:30 AM', icon: Zap },
  { title: '3-Day Exchange', text: 'Defective items exchanged within 3 days', icon: PackageCheck },
  { title: 'Cash on Delivery', text: 'Available in 150 cities', icon: Check },
  { title: 'Need Help?', text: '09 954 000 040 · Mon–Sat, 9 AM–5 PM', icon: Headphones },
]

const brands = ['HJC', 'OXFORD', 'GIVI', 'MOTUL', 'PUIG', 'KAPPA', 'MAXX']
const slides = [
  { eyebrow: 'GEAR UP FOR THE RIDE', title: 'Accessories for\nevery journey', text: 'Helmets, luggage, lighting and thoughtful upgrades for your bike.', action: 'Shop accessories', image: 'photo-1558981806-ec527fa84c39' },
  { eyebrow: 'PACK MORE. GO FURTHER.', title: 'Ready for the\nlong way round', text: 'Practical storage and touring essentials for every road.', action: 'Shop luggage', image: 'photo-1558981403-c5f9899a28bc' },
  { eyebrow: 'RIDE READY', title: 'Comfort meets\nprotection', text: 'Rider-first helmets, gloves and gear for the miles ahead.', action: 'Shop riding gear', image: 'photo-1558981782-8d4c5fbaa1b7' },
]

function App() {
  const isCatalogPage = window.location.pathname.replace(/\/$/, '') === '/products'
  const [products, setProducts] = useState<Product[]>([])
  const [storeBrands, setStoreBrands] = useState<string[]>(brands)
  const [productsLoading, setProductsLoading] = useState(true)
  const [productsError, setProductsError] = useState('')
  const [productImageIndexes, setProductImageIndexes] = useState<Record<string, number>>({})
  const [language, setLanguage] = useState<Language>('my')
  const t = translations[language]
  const checkoutText = language === 'my'
    ? {
        title: 'ဖုန်းနံပါတ်ဖြင့် ဝင်ရောက်ခြင်း', phone: 'ဖုန်းနံပါတ်', phonePlaceholder: '၀၉ ၁၂၃ ၄၅၆ ၇၈၉',
        intro: 'ငွေရှင်းရန် SMS ကုဒ်ဖြင့် ဖုန်းနံပါတ်ကို အတည်ပြုပါ။ အကောင့်မရှိသေးလျှင် အလိုအလျောက် ဖွင့်ပေးပါမည်။',
        privacy: 'ကုဒ်ကို Twilio Verify မှ ဖန်တီးပို့ဆောင်ပြီး ကျွန်ုပ်တို့၏ ဆာဗာတွင် မသိမ်းဆည်းပါ။',
        sendCode: 'ကုဒ် ပို့ရန်', verify: 'အတည်ပြုရန်', resend: 'ကုဒ် ပြန်ပို့ရန်', resendIn: 'ပြန်ပို့ရန် ကျန်စက္ကန့်',
        otpLabel: 'SMS ကုဒ်', otpSentTo: 'ကုဒ် ပို့ပြီးပါပြီ —', smsNote: 'ဖုန်းနံပါတ်သို့ ဂဏန်း ၆ လုံးကုဒ် ပို့ပါမည်။',
        signedIn: 'ဝင်ရောက်ပြီးပါပြီ', success: 'သင့်ဖုန်းနံပါတ်ဖြင့် အတည်ပြုပြီးပါပြီ။',
        waiting: 'ခဏစောင့်ပါ…', failed: 'ဝင်ရောက်၍မရပါ။ ဖုန်းနံပါတ်နှင့် ကုဒ်ကို စစ်ဆေးပါ။',
        noToken: 'အတည်ပြုမှု မအောင်မြင်ပါ။ ကုဒ် ပြန်တောင်းပြီး ထပ်စမ်းပါ။',
        shippingTitle: 'ပို့ဆောင်ရန် အချက်အလက်',
        shippingIntro: 'အော်ဒါပို့ဆောင်ရမည့် နေရာကို ဖြည့်ပါ။ လက်ရှိတွင် မြန်မာနိုင်ငံအတွင်းသာ ပို့ဆောင်ပါသည်။',
        fullName: 'အမည် အပြည့်အစုံ', fullNamePlaceholder: 'အောင်အောင်',
        email: 'အီးမေးလ်', emailPlaceholder: 'you@example.com',
        address: 'ပို့ဆောင်ရမည့် လိပ်စာ', addressPlaceholder: 'အိမ်နံပါတ်၊ လမ်၊ မြို့နယ်',
        city: 'မြို့', cityPlaceholder: 'ရန်ကုန်',
        postal: 'စာတိုက်ကုဒ်', postalPlaceholder: '၁၁၁၈၁',
        deliveryOptions: 'ပို့ဆောင်မှု ရွေးချယ်စရာများ', loadingDelivery: 'ပို့ဆောင်မှု ရွေးချယ်စရာများ ရယူနေသည်…',
        chooseDelivery: 'ဆက်လုပ်ရန် ပို့ဆောင်မှု တစ်ခုကို ရွေးပါ။',
        saveAddress: 'ပို့ဆောင်မှု ရွေးချယ်စရာများ ကြည့်ရန်',
        editAddress: 'လိပ်စာ ပြင်ရန်', deliverTo: 'ပို့ဆောင်ရမည့်နေရာ',
        continueToPayment: 'ငွေရှင်းရန် ဆက်လုပ်ပါ',
        paymentTitle: 'ငွေရှင်းခြင်း',
        paymentIntro: 'ငွေပေးချေမှု နည်းလမ်းကို ရွေးပါ။ အော်ဒါတင်ပြီးသည်နှင့် အတည်ပြုပါမည်။',
        cod: 'ပစ္စည်းရောက်မှ ငွေချေခြင်း', delivery: 'ပို့ဆောင်ခ', total: 'စုစုပေါင်း',
        payNow: 'အော်ဒါ တင်ရန်', placingOrder: 'အော်ဒါ တင်နေသည်…',
        completeTitle: 'အော်ဒါ အတည်ပြုပြီး',
        orderPlaced: 'အော်ဒါတင်မှုအတွက် ကျေးဇူးတင်ပါသည်',
        orderThanks: 'သင့်အော်ဒါကို အတည်ပြုပြီးပါပြီ။ ပို့ဆောင်မှု စီစဉ်ရန် ဖုန်းဆက်ပါမည်။',
        orderNumber: 'အော်ဒါနံပါတ်',
        requiredFields: 'အမည်၊ ဖုန်းနံပါတ်၊ အီးမေးလ်နှင့် ပို့ဆောင်ရမည့် လိပ်စာ ဖြည့်ပါ။',
        invalidEmail: 'မှန်ကန်သော အီးမေးလ် ထည့်ပါ။',
        noDelivery: 'ဤလိပ်စာအတွက် ပို့ဆောင်မှု မရှိပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
        noVariant: 'ဤပစ္စည်းတစ်ခုကို အွန်လိုင်းမှ မှာယူ၍ မရသေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
        paymentUnavailable: 'ငွေပေးချေမှု နည်းလမ်း မရှိပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
        checkoutFailed: 'ငွေရှင်းခြင်းကို မပြီးမြောက်နိုင်ပါ။ ထပ်စမ်းပါ။',
        cartEmpty: 'ဈေးခြင်းထဲတွင် ပစ္စည်းမရှိပါ။ ငွေမရှင်းမီ ပစ္စည်းတစ်ခု ထည့်ပါ။',
      }
    : {
        title: 'Checkout sign in', phone: 'Phone number', phonePlaceholder: '09 123 456 789',
        intro: 'Confirm your phone number with an SMS code to continue to checkout. A new account is created on first sign-in.',
        privacy: 'Twilio Verify creates and delivers the code; our server never stores or sees it.',
        sendCode: 'Send code', verify: 'Verify and continue', resend: 'Send a new code', resendIn: 'Resend available in',
        otpLabel: 'SMS code', otpSentTo: 'Code sent to', smsNote: 'We send a 6-digit code by SMS to this number.',
        signedIn: 'You’re signed in', success: 'Your phone number is verified.',
        waiting: 'Please wait…', failed: 'Could not sign in. Check your phone number and code.',
        noToken: 'Verification did not return a session. Request a new code and try again.',
        shippingTitle: 'Delivery details',
        shippingIntro: 'Where should we deliver? We currently ship inside Myanmar only.',
        fullName: 'Full name', fullNamePlaceholder: 'Aung Aung',
        email: 'Email address', emailPlaceholder: 'you@example.com',
        address: 'Delivery address', addressPlaceholder: 'House number, street, township',
        city: 'City', cityPlaceholder: 'Yangon',
        postal: 'Postal code', postalPlaceholder: '11181',
        deliveryOptions: 'Delivery options', loadingDelivery: 'Loading delivery options…',
        chooseDelivery: 'Choose a delivery option to continue.',
        saveAddress: 'Continue to delivery options',
        editAddress: 'Edit address', deliverTo: 'Deliver to',
        continueToPayment: 'Continue to payment',
        paymentTitle: 'Payment',
        paymentIntro: 'Choose a payment method. Your order is confirmed as soon as you place it.',
        cod: 'Cash on delivery', delivery: 'Delivery', total: 'Total',
        payNow: 'Place order', placingOrder: 'Placing your order…',
        completeTitle: 'Order confirmed',
        orderPlaced: 'Thank you for your order',
        orderThanks: 'Your order is confirmed. We will call you to arrange delivery.',
        orderNumber: 'Order number',
        requiredFields: 'Fill in your name, phone, email and delivery address.',
        invalidEmail: 'Enter a valid email address.',
        noDelivery: 'No delivery option is available for this address. Please contact the shop.',
        noVariant: 'One of these items cannot be ordered online right now. Please contact the shop.',
        paymentUnavailable: 'No payment method is available right now. Please contact the shop.',
        checkoutFailed: 'Checkout could not be completed. Please try again.',
        cartEmpty: 'Your cart is empty. Add a product before checking out.',
      }
  const otpErrorText: Record<string, string> = language === 'my'
    ? {
        OTP_RESEND_COOLDOWN: 'ကုဒ်အသစ် တောင်းရန် ခဏစောင့်ပါ။',
        OTP_TOO_MANY_REQUESTS: 'တစ်နာရီအတွင်း ကုဒ် အများဆုံး တောင်းပြီးပါပြီ။ နောက်မှ ထပ်စမ်းပါ။',
        OTP_TOO_MANY_ATTEMPTS: 'မှားယွင်း စမ်းသပ်မှု များလွန်းပါသည်။ ကုဒ်အသစ် တောင်းပါ။',
        OTP_EXPIRED: 'ကုဒ် သက်တမ်းကုန်သွားပါပြီ။ ကုဒ်အသစ် တောင်းပါ။',
        OTP_ALREADY_VERIFIED: 'ဤကုဒ်ကို အသုံးပြုပြီးပါပြီ။ ကုဒ်အသစ် တောင်းပါ။',
        OTP_INVALID_CODE: 'ကုဒ် မမှန်ပါ။ ပြန်စစ်ပြီး ထပ်စမ်းပါ။',
        INVALID_OTP_CODE: 'ဂဏန်း ၄ လုံးမှ ၁၀ လုံးအတွင်း ကုဒ် ထည့်ပါ။',
        INVALID_PHONE_NUMBER: 'ဖုန်းနံပါတ် ပုံစံ မမှန်ပါ။ ဥပမာ ၀၉ ၁၂၃ ၄၅၆ ၇၈၉',
        SMS_OTP_NOT_CONFIGURED: 'SMS ပို့ခြင်း မဖွင့်ရသေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
        OTP_PROVIDER_UNAVAILABLE: 'SMS ပို့ခြင်း ခေတ္တမရပါ။ ခဏနေမှ ထပ်စမ်းပါ။',
        OTP_PROVIDER_ERROR: 'SMS ပို့ခြင်း မအောင်မြင်ပါ။ ထပ်စမ်းပါ။',
        OTP_COUNTRY_NOT_SUPPORTED: 'လက်ရှိတွင် ဤနိုင်ငံ၏ ဖုန်းနံပါတ်များသို့ SMS ကုဒ် မပို့ရသေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
        OTP_RECIPIENT_NOT_VERIFIED: 'ဤဖုန်းနံပါတ်သို့ ကုဒ် မပို့နိုင်သေးပါ။ ဆိုင်သို့ ဆက်သွယ်ပါ။',
      }
    : {
        OTP_RESEND_COOLDOWN: 'A code was just sent. Wait a moment before requesting a new one.',
        OTP_TOO_MANY_REQUESTS: 'Too many codes requested in the last hour. Try again later.',
        OTP_TOO_MANY_ATTEMPTS: 'Too many incorrect codes. Request a new code.',
        OTP_EXPIRED: 'This code expired. Request a new code.',
        OTP_ALREADY_VERIFIED: 'This code was already used. Request a new code.',
        OTP_INVALID_CODE: 'That code is not correct. Check the SMS and try again.',
        INVALID_OTP_CODE: 'Enter the 4 to 10 digit code from the SMS.',
        INVALID_PHONE_NUMBER: 'That phone number is not valid. Example: 09 123 456 789',
        SMS_OTP_NOT_CONFIGURED: 'SMS sign-in is not enabled yet. Please contact the shop.',
        OTP_PROVIDER_UNAVAILABLE: 'The SMS provider is unavailable right now. Try again shortly.',
        OTP_PROVIDER_ERROR: 'The SMS could not be sent. Please try again.',
        OTP_COUNTRY_NOT_SUPPORTED: 'SMS codes cannot be sent to this country yet. Please contact the shop.',
        OTP_RECIPIENT_NOT_VERIFIED: 'This number is not allowed to receive codes yet. Please contact the shop.',
      }
  const describeOtpError = (error: unknown): string => {
    const candidate = error as { code?: string; message?: string }
    const key = candidate?.code || candidate?.message || ''
    return otpErrorText[key] || candidate?.message || checkoutText.failed
  }
  const [query, setQuery] = useState(() => new URLSearchParams(window.location.search).get('q') || '')
  const [cartItems, setCartItems] = useState<Record<string, number>>({})
  const [cartOpen, setCartOpen] = useState(false)
  const [checkoutStep, setCheckoutStep] = useState<'cart' | 'details' | 'shipping' | 'payment' | 'complete'>('cart')
  const [phone, setPhone] = useState('')
  const [otpCode, setOtpCode] = useState('')
  const [otpChallengeId, setOtpChallengeId] = useState('')
  const [otpResendIn, setOtpResendIn] = useState(0)
  const [isAuthenticating, setIsAuthenticating] = useState(false)
  const [checkoutError, setCheckoutError] = useState('')
  const [shippingName, setShippingName] = useState('')
  const [shippingEmail, setShippingEmail] = useState('')
  const [shippingPhone, setShippingPhone] = useState('')
  const [shippingAddress, setShippingAddress] = useState('')
  const [shippingCity, setShippingCity] = useState('Yangon')
  const [shippingPostal, setShippingPostal] = useState('')
  const [shippingOptions, setShippingOptions] = useState<MaxxShippingOption[]>([])
  const [selectedShippingOptionId, setSelectedShippingOptionId] = useState('')
  const [paymentProviders, setPaymentProviders] = useState<MaxxPaymentProvider[]>([])
  const [selectedPaymentProviderId, setSelectedPaymentProviderId] = useState('')
  const [activeCart, setActiveCart] = useState<MaxxCart | null>(null)
  const [placedOrder, setPlacedOrder] = useState<MaxxOrder | null>(null)
  const [isPlacingOrder, setIsPlacingOrder] = useState(false)
  const cartIdRef = useRef('')
  const regionIdRef = useRef('')
  const paymentSessionRef = useRef('')
  const [activeSlide, setActiveSlide] = useState(0)
  const [categoryOpen, setCategoryOpen] = useState(false)
  const [selectedCategory, setSelectedCategory] = useState(() => new URLSearchParams(window.location.search).get('category') || '')
  const [notice, setNotice] = useState('')

  useEffect(() => {
    const backendUrl = import.meta.env.VITE_MEDUSA_BACKEND_URL
    const publishableKey = import.meta.env.VITE_MEDUSA_PUBLISHABLE_KEY

    if (!backendUrl || !publishableKey || publishableKey === 'pk_...') {
      setProductsError('Medusa URL or publishable key is missing. Check the frontend .env file.')
      setProductsLoading(false)
      return
    }

    const baseUrl = backendUrl.replace(/\/$/, '')
    const headers = { 'x-publishable-api-key': publishableKey }

    fetch(`${baseUrl}/store/regions`, { headers })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Could not load Medusa regions (${response.status})`)
        return response.json() as Promise<{ regions?: Array<{ id: string; currency_code: string }> }>
      })
      .then(({ regions = [] }) => {
        const mmkRegion = regions.find((region) => region.currency_code.toLowerCase() === 'mmk')
        if (!mmkRegion) throw new Error('No MMK region is available in Medusa.')
        const params = new URLSearchParams({ limit: '100', region_id: mmkRegion.id })
        params.set('fields', '*variants.calculated_price,+variants.inventory_quantity,+metadata,+tags')
        return fetch(`${baseUrl}/store/products?${params}`, { headers })
      })
      .then(async (response) => {
        if (!response.ok) throw new Error(`Medusa returned ${response.status}`)
        return response.json() as Promise<{ products?: Array<Record<string, any>> }>
      })
      .then(({ products: medusaProducts = [] }) => {
        const mappedProducts = medusaProducts.flatMap((product): Product[] => {
          const variant = product.variants?.[0]
          const amount = variant?.calculated_price?.calculated_amount
            ?? variant?.prices?.[0]?.amount
            ?? 0
          const images = [...new Set([product.thumbnail, ...(product.images || []).map((item: { url?: string }) => item.url)].filter((url): url is string => Boolean(url)))]
          const image = images[0] || ''
          const category = product.categories?.[0]?.name || product.type?.value || inferProductCategory(product.title || '')
          if (!category || category === 'Motorcycle Accessories') return []
          const isBestSeller = product.metadata?.best_seller === true
            || product.metadata?.best_seller === 'true'
            || product.tags?.some((tag: { value?: string; name?: string }) => /best.?seller/i.test(tag.value || tag.name || ''))
          return [{
            id: product.id,
            variantId: variant?.id,
            name: product.title || 'Untitled product',
            category,
            brand: product.metadata?.brand || product.brand?.name || 'MAXX',
            price: Number(amount),
            image,
            images,
            soldOut: variant?.inventory_quantity === 0,
            isBestSeller,
          }]
        })
        setProducts(mappedProducts)
      })
      .catch((error: unknown) => {
        console.error('Could not load products from Medusa:', error)
        setProductsError('Could not load products from Medusa. Check the backend connection and try refreshing.')
      })
      .finally(() => setProductsLoading(false))
  }, [])

  useEffect(() => {
    getMotorcycleBrands()
      .then(({ brands: medusaBrands }) => {
        if (medusaBrands?.length) setStoreBrands(medusaBrands.map((brand) => brand.name))
      })
      .catch((error: unknown) => console.error('Could not load motorcycle brands from Medusa:', error))
  }, [])

  useEffect(() => {
    if (otpResendIn <= 0) return
    const timer = window.setTimeout(() => setOtpResendIn((seconds) => seconds - 1), 1000)
    return () => window.clearTimeout(timer)
  }, [otpResendIn])

  const mySlides = [
    { eyebrow: 'စီးနင်းမှုအတွက် အဆင်သင့်', title: 'ခရီးတိုင်းအတွက်\nဆိုင်ကယ်အသုံးအဆောင်', text: 'ဦးထုပ်၊ အိတ်၊ မီးနှင့် သင့်ဆိုင်ကယ်အတွက် အသုံးဝင်သောပစ္စည်းများ။', action: 'အသုံးအဆောင်များ ကြည့်ရန်' },
    { eyebrow: 'ပိုထည့်ပါ။ ပိုဝေးဝေးသွားပါ။', title: 'ခရီးရှည်အတွက်\nအသင့်ပြင်ဆင်ပါ', text: 'ခရီးလမ်းတိုင်းအတွက် အသုံးဝင်သော အိတ်နှင့် သိုလှောင်ပစ္စည်းများ။', action: 'အိတ်များ ကြည့်ရန်' },
    { eyebrow: 'စီးနင်းရန် အဆင်သင့်', title: 'သက်တောင့်သက်သာနှင့်\nလုံခြုံမှု', text: 'ခရီးရှည်အတွက် ယုံကြည်စိတ်ချရသော ဦးထုပ်၊ လက်အိတ်နှင့် ဝတ်စုံများ။', action: 'စီးနင်းဝတ်စုံ ကြည့်ရန်' },
  ]
  const slide = { ...slides[activeSlide], ...(language === 'my' ? mySlides[activeSlide] : {}) }
  const localizedSlides = slides.map((item, index) => ({ ...item, ...(language === 'my' ? mySlides[index] : {}) }))
  const categoryName = (name: string) => language === 'my' ? categoryLabels[name] || name : name
  const productName = (id: string, name: string) => language === 'my' ? productTranslations[id]?.name || name : name
  const productCategory = (id: string, category: string) => language === 'my' ? productTranslations[id]?.category || categoryName(category) : category
  const localPrice = (price: number) => formatPrice(price).replace(' Ks', language === 'my' ? ' ကျပ်' : ' Ks')

  useEffect(() => {
    document.documentElement.lang = language
    document.title = language === 'my' ? 'MAXX Moto — ဆိုင်ကယ်အသုံးအဆောင်များ' : 'MAXX Motorcycle — Accessories for every ride'
  }, [language])
  const cartCount = Object.values(cartItems).reduce((total, quantity) => total + quantity, 0)
  const cartProducts = Object.entries(cartItems).flatMap(([id, quantity]) => {
    const product = products.find((item) => item.id === id)
    return product ? [{ product, quantity }] : []
  })
  const cartSubtotal = cartProducts.reduce((total, { product, quantity }) => total + product.price * quantity, 0)

  const visibleProducts = useMemo(() => {
    const normalized = query.trim().toLowerCase()
    return products.filter((product) => {
      const localized = productTranslations[product.id]
      const matchesSearch = !normalized || `${product.name} ${product.category} ${product.brand} ${localized?.name || ''} ${localized?.category || ''}`.toLowerCase().includes(normalized)
      const matchesCategory = !selectedCategory || product.category === selectedCategory
      return matchesSearch && matchesCategory
    })
  }, [products, query, selectedCategory])

  const bestSellerProducts = products.filter((product) => product.isBestSeller)
  const homeProducts = (bestSellerProducts.length ? bestSellerProducts : products).slice(0, 4)
  const displayedProducts = isCatalogPage ? visibleProducts : homeProducts

  /**
   * Drops the Medusa cart that backs the current checkout. Called whenever the
   * local cart changes so the next checkout builds a cart from the right items.
   */
  const resetCartSession = () => {
    cartIdRef.current = ''
    regionIdRef.current = ''
    paymentSessionRef.current = ''
    setActiveCart(null)
    setShippingOptions([])
    setSelectedShippingOptionId('')
    setPaymentProviders([])
    setSelectedPaymentProviderId('')
    setPlacedOrder(null)
  }

  const addToCart = (id: string, name: string) => {
    resetCartSession()
    setCartItems((items) => ({ ...items, [id]: (items[id] || 0) + 1 }))
    setNotice(`${name} ${t.addSuccess}`)
    window.setTimeout(() => setNotice(''), 2600)
  }

  const changeCartQuantity = (id: string, change: number) => {
    resetCartSession()
    setCartItems((items) => {
      const nextQuantity = (items[id] || 0) + change
      if (nextQuantity <= 0) {
        const { [id]: _removed, ...remaining } = items
        return remaining
      }
      return { ...items, [id]: nextQuantity }
    })
  }

  const startCheckout = () => {
    setCheckoutError('')
    setOtpChallengeId('')
    setOtpCode('')
    setOtpResendIn(0)
    resetCartSession()

    const token = getAuthToken()
    if (!token) {
      setCheckoutStep('details')
      return
    }

    // A stored customer token means the phone is already verified. Refresh the
    // customer so the delivery form can be prefilled.
    setCheckoutStep('shipping')
    getCurrentCustomer(token)
      .then(({ customer }) => {
        if (customer.phone) setShippingPhone((current) => current || customer.phone || '')
        if (customer.first_name) setShippingName((current) => current || customer.first_name || '')
        if (customer.email) setShippingEmail((current) => current || customer.email || '')
      })
      .catch(() => {
        clearAuthToken()
        setCheckoutStep('details')
      })
  }

  const resetOtp = () => {
    setOtpChallengeId('')
    setOtpCode('')
    setOtpResendIn(0)
    setCheckoutError('')
  }

  const sendOtpCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')
    setIsAuthenticating(true)
    try {
      const { challenge, resend_after_seconds } = await requestPhoneOtpCode(phone)
      setOtpChallengeId(challenge.id)
      setOtpCode('')
      setOtpResendIn(resend_after_seconds)
    } catch (error) {
      setCheckoutError(describeOtpError(error))
    } finally {
      setIsAuthenticating(false)
    }
  }

  const verifyOtpCode = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')
    setIsAuthenticating(true)
    try {
      const result = await verifyPhoneOtpCode({ challengeId: otpChallengeId, phone, code: otpCode })
      if (!result.token) throw new Error(checkoutText.noToken)
      saveAuthToken(result.token)
      setShippingPhone(result.challenge.phone_number)
      setCheckoutStep('shipping')
    } catch (error) {
      setCheckoutError(describeOtpError(error))
    } finally {
      setIsAuthenticating(false)
    }
  }

  const describeCheckoutError = (error: unknown) =>
    error instanceof Error && error.message ? error.message : checkoutText.checkoutFailed

  const prepareCheckoutCart = async (): Promise<string> => {
    const token = getAuthToken() || undefined
    if (cartIdRef.current) return cartIdRef.current
    if (!cartProducts.length) throw new Error(checkoutText.cartEmpty)

    const region = await getStoreRegion()
    regionIdRef.current = region.id

    let cart = await createCart(region.id, token)
    for (const { product, quantity } of cartProducts) {
      if (!product.variantId) throw new Error(checkoutText.noVariant)
      cart = await addCartLineItem(cart.id, product.variantId, quantity, token)
    }

    cartIdRef.current = cart.id
    setActiveCart(cart)
    return cart.id
  }

  const submitShippingDetails = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setCheckoutError('')

    const name = shippingName.trim()
    const email = shippingEmail.trim()
    const contactPhone = shippingPhone.trim()
    const address = shippingAddress.trim()
    const city = shippingCity.trim()

    if (!name || !email || !contactPhone || !address || !city) {
      setCheckoutError(checkoutText.requiredFields)
      return
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCheckoutError(checkoutText.invalidEmail)
      return
    }

    setIsPlacingOrder(true)
    try {
      const token = getAuthToken() || undefined
      const cartId = await prepareCheckoutCart()
      const [firstName, ...restOfName] = name.split(/\s+/)
      const shippingAddressPayload = {
        first_name: firstName,
        ...(restOfName.length ? { last_name: restOfName.join(' ') } : {}),
        address_1: address,
        city,
        ...(shippingPostal.trim() ? { postal_code: shippingPostal.trim() } : {}),
        country_code: 'mm',
        phone: contactPhone,
      }

      const cart = await updateCart(cartId, {
        email,
        shipping_address: shippingAddressPayload,
        billing_address: shippingAddressPayload,
      }, token)
      setActiveCart(cart)

      const options = await getCartShippingOptions(cartId)
      if (!options.length) throw new Error(checkoutText.noDelivery)
      setShippingOptions(options)
      setSelectedShippingOptionId((current) =>
        options.some((option) => option.id === current) ? current : options[0].id
      )
    } catch (error) {
      setCheckoutError(describeCheckoutError(error))
    } finally {
      setIsPlacingOrder(false)
    }
  }

  const editShippingAddress = () => {
    setShippingOptions([])
    setSelectedShippingOptionId('')
    setCheckoutError('')
  }

  const continueToPayment = async () => {
    setCheckoutError('')
    const cartId = cartIdRef.current
    const optionId = selectedShippingOptionId || shippingOptions[0]?.id

    if (!cartId || !optionId) {
      setCheckoutError(checkoutText.noDelivery)
      return
    }

    setIsPlacingOrder(true)
    try {
      const token = getAuthToken() || undefined
      const cart = await setCartShippingMethod(cartId, optionId, token)
      setActiveCart(cart)

      const providers = await getPaymentProviders(regionIdRef.current || cart.region_id || '')
      if (!providers.length) throw new Error(checkoutText.paymentUnavailable)
      setPaymentProviders(providers)

      const providerId = providers.some((provider) => provider.id === selectedPaymentProviderId)
        ? selectedPaymentProviderId
        : providers[0].id
      setSelectedPaymentProviderId(providerId)

      if (paymentSessionRef.current !== providerId) {
        await initCartPaymentSession(cartId, providerId, token)
        paymentSessionRef.current = providerId
      }
      setCheckoutStep('payment')
    } catch (error) {
      setCheckoutError(describeCheckoutError(error))
    } finally {
      setIsPlacingOrder(false)
    }
  }

  const placeOrder = async () => {
    setCheckoutError('')
    const cartId = cartIdRef.current
    if (!cartId) {
      setCheckoutError(checkoutText.checkoutFailed)
      return
    }

    setIsPlacingOrder(true)
    try {
      const token = getAuthToken() || undefined
      if (selectedPaymentProviderId && paymentSessionRef.current !== selectedPaymentProviderId) {
        await initCartPaymentSession(cartId, selectedPaymentProviderId, token)
        paymentSessionRef.current = selectedPaymentProviderId
      }

      const result = await completeCart(cartId, token)
      if (result.type !== 'order') throw new Error(result.error?.message || checkoutText.checkoutFailed)

      setPlacedOrder(result.order)
      setCheckoutStep('complete')
      setCartItems({})
      cartIdRef.current = ''
      regionIdRef.current = ''
      paymentSessionRef.current = ''
      setActiveCart(null)
      setShippingOptions([])
      setSelectedShippingOptionId('')
      setPaymentProviders([])
      setSelectedPaymentProviderId('')
    } catch (error) {
      setCheckoutError(describeCheckoutError(error))
    } finally {
      setIsPlacingOrder(false)
    }
  }

  const goBackInCheckout = () => {
    setCheckoutError('')
    if (checkoutStep === 'details') {
      setCheckoutStep('cart')
      return
    }
    if (checkoutStep === 'shipping') {
      if (shippingOptions.length) {
        editShippingAddress()
        return
      }
      setCheckoutStep('cart')
      return
    }
    if (checkoutStep === 'payment') setCheckoutStep('shipping')
  }

  const shippingAmount = (option: MaxxShippingOption) =>
    option.calculated_price?.calculated_amount ?? option.amount ?? 0

  const paymentLabel = (providerId: string) =>
    providerId === 'pp_system_default' ? checkoutText.cod : providerId

  const closeCart = () => {
    setCartOpen(false)
    setCheckoutStep('cart')
    setCheckoutError('')
    setPhone('')
    setOtpCode('')
    setOtpChallengeId('')
    setOtpResendIn(0)
    resetCartSession()
  }

  const pickCategory = (label: string) => {
    setCategoryOpen(false)
    const category = label === selectedCategory ? '' : label
    if (isCatalogPage) {
      setSelectedCategory(category)
      const params = new URLSearchParams(window.location.search)
      category ? params.set('category', category) : params.delete('category')
      window.history.replaceState({}, '', `/products${params.size ? `?${params}` : ''}`)
    } else {
      const params = new URLSearchParams()
      if (category) params.set('category', category)
      window.location.href = `/products${params.size ? `?${params}` : ''}`
    }
  }

  return (
    <>
      <div className="utility-bar">
        <div className="page-width utility-inner">
          <p><span className="live-dot" /> <strong>{t.hotline}</strong>&nbsp; 09 954 000 040 <span className="utility-sep">|</span> <span className="utility-hours">{t.hours}</span></p>
          <nav aria-label="Helpful links"><a href="#help">{t.trackOrder}</a><a href="#about">{t.about}</a><a href="#contact">{t.contact}</a><a href="#help">{t.faqs}</a><button className="language-toggle" aria-label={`Switch language to ${t.switchLanguage}`} onClick={() => setLanguage(language === 'my' ? 'en' : 'my')}>{t.switchLanguage}</button></nav>
        </div>
      </div>

      <header className="site-header">
        <div className="page-width header-inner">
          <a href="/" className="brand" aria-label="Maxx Motorcycle home">
            <span className="maxx-mark" aria-hidden="true"><span>MAX</span><i>X</i><b /></span>
            <span className="brand-name">Maxx<span> Moto</span><small>MOTORCYCLE PARTS & ACCESSORIES</small></span>
          </a>

          <div className="category-menu-wrap">
            <button className={`category-toggle ${categoryOpen ? 'is-open' : ''}`} onClick={() => setCategoryOpen((open) => !open)} aria-expanded={categoryOpen}>
              <Menu size={17} /> <span>{selectedCategory ? categoryName(selectedCategory) : t.categories}</span><ChevronDown size={15} className="category-chevron" />
            </button>
            {categoryOpen && <div className="category-dropdown">
              <p className="dropdown-kicker">{t.shopByCategory}</p>
              {categories.map(({ label, icon: Icon }) => <button key={label} onClick={() => pickCategory(label)}><Icon size={17} /><span>{categoryName(label)}</span><ArrowRight size={14} /></button>)}
            </div>}
          </div>

          <form className="search-form" onSubmit={(event) => { event.preventDefault(); if (!isCatalogPage) window.location.href = `/products${query ? `?q=${encodeURIComponent(query)}` : ''}` }}>
            <Search size={18} className="search-leading" />
            <input aria-label={t.search} placeholder={t.search} value={query} onChange={(event) => setQuery(event.target.value)} />
            {query && <button type="button" className="clear-search" aria-label="Clear search" onClick={() => setQuery('')}><X size={16} /></button>}
            <button className="search-submit" aria-label="Search"><Search size={18} /></button>
          </form>

          <div className="header-actions">
            <button className="icon-button account-button" aria-label={t.accountInfo} onClick={() => setNotice(t.guestInfo)}><UserRound size={19} /></button>
            <button className="cart-button" aria-label={`Shopping cart, ${cartCount} items`} onClick={() => { setCartOpen(true); setCheckoutStep('cart') }}>
              <ShoppingCart size={19} /><span className="cart-label">Cart</span><span className="cart-count">{cartCount}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top">
        <div className="page-width">
          {!isCatalogPage && <>
          <section className="hero-grid" aria-label="Shop Maxx Motorcycle">
            <aside className="category-panel">
              <div className="panel-heading"><div><span className="eyebrow">{t.categoryEyebrow}</span><h2>{t.shopCategories}</h2></div><SlidersHorizontal size={17} /></div>
              <div className="category-list">
                {categories.map(({ label, icon: Icon }, index) => <button key={label} className={selectedCategory === label ? 'selected' : ''} onClick={() => pickCategory(label)}>
                  <span className="category-icon"><Icon size={17} strokeWidth={1.8} /></span><span>{categoryName(label)}</span><span className="category-index">0{index + 1}</span>
                </button>)}
              </div>
              <a className="category-footer" href="/products">{t.browseCategories} <ArrowRight size={15} /></a>
            </aside>

            <section className="hero-banner" style={{ backgroundImage: `url(https://images.unsplash.com/${slide.image}?auto=format&fit=crop&w=1600&q=85)` }} aria-label={t.carouselLabel}>
              <div className="banner-overlay" />
              <div className="banner-grain" />
              <div className="banner-content" key={activeSlide}>
                <div className="banner-kicker"><span className="kicker-line" />{slide.eyebrow}<span className="kicker-line" /></div>
                <h1>{slide.title.split('\n').map((line) => <span key={line}>{line}</span>)}</h1>
                <p>{slide.text}</p>
                <button className="banner-cta" onClick={() => { const category = activeSlide === 2 ? 'Helmets & Protection' : activeSlide === 1 ? 'Luggage & Storage' : ''; window.location.href = `/products${category ? `?category=${encodeURIComponent(category)}` : ''}` }}>{slide.action}<ArrowRight size={16} /></button>
              </div>
              <div className="banner-meta"><span>01 — 03</span><span>{t.heroMeta}</span><span>EST. MMXX</span></div>
              <div className="slide-controls">{localizedSlides.map((item, index) => <button key={item.eyebrow} className={index === activeSlide ? 'active' : ''} onClick={() => setActiveSlide(index)} aria-label={item.eyebrow}><span>{item.eyebrow}</span><i /></button>)}</div>
            </section>

            <aside className="benefits-panel" id="help">
              <div className="benefits-heading"><span className="eyebrow">{t.promise}</span><h2>{t.promiseTitle}</h2></div>
              <div className="benefit-list">{benefits.map(({ title, icon: Icon }, index) => <div className="benefit-row" key={title}>
                <span className="benefit-icon"><Icon size={17} strokeWidth={1.8} /></span><div><h3>{t.benefits[index]}</h3><p>{t.benefitText[index]}</p></div>
              </div>)}</div>
              <p className="benefit-footnote">{t.terms}</p>
            </aside>
          </section>

          <section className="brand-section" aria-label="Brands we carry">
            <div className="brand-intro"><span className="eyebrow">{t.trusted}</span><span>{t.brandsCarry}</span></div>
            <div className="brand-rail">{storeBrands.map((brand, index) => <div className={`brand-tile brand-${index % 7}`} key={brand}><span>{brand}</span></div>)}</div>
          </section>
          </>}

          {isCatalogPage && <div className="catalog-heading">
            <a href="/">← {language === 'my' ? 'ပင်မစာမျက်နှာ' : 'Home'}</a>
            <span className="eyebrow">{language === 'my' ? 'ဆိုင်ကယ်အသုံးအဆောင်များ' : 'MOTORCYCLE ACCESSORIES'}</span>
            <h1>{language === 'my' ? 'ပစ္စည်းအားလုံး' : 'Shop all accessories'}</h1>
          </div>}

          <section className="products-section" id="products">
            <div className="section-title-row">
              {isCatalogPage ? <div className="catalog-count">{displayedProducts.length} {language === 'my' ? 'မျိုး' : 'products'}</div> : <div className="section-title-copy"><div className="section-overline"><span /> {bestSellerProducts.length ? (language === 'my' ? 'လူကြိုက်အများဆုံး' : 'BEST SELLERS') : (language === 'my' ? 'အထူးရွေးချယ်မှု' : 'FEATURED ACCESSORIES')}</div><h2>{bestSellerProducts.length ? (language === 'my' ? 'လူကြိုက်အများဆုံး' : 'Best sellers') : (language === 'my' ? 'အထူးရွေးချယ်ထားသော ပစ္စည်းများ' : 'Featured accessories')}<span className="title-count">{displayedProducts.length.toString().padStart(2, '0')}</span></h2><p>{t.productDescription}</p></div>}
              <div className="product-tools">
                {!isCatalogPage && <a className="all-products" href="/products">{language === 'my' ? 'အားလုံးကြည့်ရန်' : 'View more'} <ArrowRight size={15} /></a>}
              </div>
            </div>
            {productsLoading ? <p role="status">Loading products from Medusa…</p> : productsError ? <p role="alert">{productsError}</p> : displayedProducts.length ? <div className="product-grid">{displayedProducts.map((product, index) => {
              const images = product.images?.length ? product.images : product.image ? [product.image] : []
              const imageIndex = (productImageIndexes[product.id] || 0) % Math.max(images.length, 1)
              return <article className="product-card" key={product.id} style={{ animationDelay: `${index * 55}ms` }}>
              <div className="product-image-wrap">
                {images[imageIndex] && <img src={images[imageIndex]} alt={`${productName(product.id, product.name)} photo ${imageIndex + 1}`} loading="lazy" />}
                {images.length > 1 && <>
                  <button className="product-image-arrow prev" type="button" aria-label={`Previous photo of ${product.name}`} onClick={() => setProductImageIndexes((current) => ({ ...current, [product.id]: (imageIndex - 1 + images.length) % images.length }))}><ArrowLeft size={15} /></button>
                  <button className="product-image-arrow next" type="button" aria-label={`Next photo of ${product.name}`} onClick={() => setProductImageIndexes((current) => ({ ...current, [product.id]: (imageIndex + 1) % images.length }))}><ArrowRight size={15} /></button>
                </>}
                <span className={`product-tag ${product.soldOut ? 'sold-out' : ''}`}>{product.soldOut ? t.soldOut : language === 'my' && product.tag === 'NEW' ? 'အသစ်' : language === 'my' && product.tag === 'POPULAR' ? 'လူကြိုက်များ' : language === 'my' && product.tag === 'JUST IN' ? 'အသစ်ရောက်' : product.tag || productCategory(product.id, product.category)}</span>
                <button className="quick-add" aria-label={`${productName(product.id, product.name)} ${t.addSuccess}`} disabled={product.soldOut} onClick={() => addToCart(product.id, productName(product.id, product.name))}><Plus size={18} /></button>
                <span className="image-index">{images.length > 1 ? `${imageIndex + 1} / ${images.length}` : `MX / 0${index + 1}`}</span>
              </div>
              <div className="product-info"><span className="product-brand">{product.brand} <span>·</span> {productCategory(product.id, product.category)}</span><h3>{productName(product.id, product.name)}</h3><div className="product-bottom"><strong>{localPrice(product.price)}</strong><button aria-label={`${productName(product.id, product.name)} ${t.addSuccess}`} disabled={product.soldOut} onClick={() => addToCart(product.id, productName(product.id, product.name))}><Plus size={15} /></button></div></div>
              </article>
            })}</div> : <div className="empty-state"><Search size={25} /><h3>{t.emptySearch}</h3><p>{t.emptySearchText}</p><button onClick={() => { setQuery(''); setSelectedCategory('') }}>{t.clearFilters}</button></div>}
          </section>

          {!isCatalogPage && <section className="newsletter" id="contact"><div><span className="eyebrow">{t.garage}</span><h2>{t.newsletterTitle}</h2><p>{t.newsletterText}</p></div><form onSubmit={(event) => { event.preventDefault(); setNotice(t.newsletterSuccess) }}><label htmlFor="email">{t.newsletterLabel}</label><div className="newsletter-input"><input id="email" type="email" placeholder={t.emailPlaceholder} required /><button aria-label={t.subscribe}><ArrowRight size={18} /></button></div><small>{t.noSpam}</small></form><div className="newsletter-art"><Bike size={155} strokeWidth={0.6} /></div></section>}
        </div>
      </main>
      {cartOpen && <div className="cart-layer">
        <button className="cart-scrim" aria-label="Close cart" onClick={closeCart} />
        <section className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title">
          <div className="cart-drawer-head">
            {checkoutStep !== 'cart' && checkoutStep !== 'complete' && <button className="drawer-back" onClick={goBackInCheckout} aria-label={t.goBack}><ArrowRight size={17} /></button>}
            <div><span className="eyebrow">{t.maxxCheckout}</span><h2 id="cart-title">{checkoutStep === 'cart' ? t.cart : checkoutStep === 'details' ? checkoutText.title : checkoutStep === 'shipping' ? checkoutText.shippingTitle : checkoutStep === 'payment' ? checkoutText.paymentTitle : checkoutText.completeTitle}</h2></div>
            <button className="drawer-close" onClick={closeCart} aria-label={t.closeCart}><X size={19} /></button>
          </div>

          {checkoutStep === 'cart' && <>
            {cartProducts.length === 0 ? <div className="cart-empty"><span><ShoppingCart size={24} /></span><h3>{t.emptyCartTitle}</h3><p>{t.emptyCartText}</p><button onClick={closeCart}>{t.continueShopping} <ArrowRight size={15} /></button></div> : <>
              <div className="cart-items-label">{cartCount} {cartCount === 1 ? t.item : t.items} · {t.cart.toUpperCase()}</div>
              <div className="cart-items">{cartProducts.map(({ product, quantity }) => <article className="cart-item" key={product.id}>
                {product.image && <img src={product.image} alt="" />}
                <div className="cart-item-copy"><span>{product.brand} · {productCategory(product.id, product.category)}</span><h3>{productName(product.id, product.name)}</h3><strong>{localPrice(product.price)}</strong>
                  <div className="quantity-controls"><button onClick={() => changeCartQuantity(product.id, -1)} aria-label={`${t.remove} 1 ${productName(product.id, product.name)}`}><Minus size={13} /></button><span>{quantity}</span><button onClick={() => changeCartQuantity(product.id, 1)} aria-label={`Add 1 ${productName(product.id, product.name)}`}><Plus size={13} /></button><button className="remove-item" onClick={() => changeCartQuantity(product.id, -quantity)}>{t.remove}</button></div>
                </div>
              </article>)}</div>
              <div className="cart-summary"><div><span>{t.subtotal}</span><strong>{localPrice(cartSubtotal)}</strong></div><p>{t.deliveryNote}</p><button className="checkout-button" onClick={startCheckout}>{t.checkout} <ArrowRight size={16} /></button><button className="continue-shopping" onClick={closeCart}>{t.continueShopping}</button></div>
            </>}
          </>}

          {checkoutStep === 'details' && <form className="checkout-form" onSubmit={otpChallengeId ? verifyOtpCode : sendOtpCode}>
            <p className="checkout-intro">{checkoutText.intro}</p>
            <label htmlFor="checkout-phone">{checkoutText.phone}</label>
            <input
              id="checkout-phone"
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              placeholder={checkoutText.phonePlaceholder}
              value={phone}
              onChange={(event) => setPhone(event.target.value)}
              readOnly={Boolean(otpChallengeId)}
              required
            />
            {otpChallengeId && <>
              <label htmlFor="checkout-code">{checkoutText.otpLabel}</label>
              <input
                id="checkout-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]*"
                maxLength={10}
                placeholder="123456"
                value={otpCode}
                onChange={(event) => setOtpCode(event.target.value)}
                required
              />
            </>}
            <p className="checkout-hint"><Shield size={15} /> {otpChallengeId ? `${checkoutText.otpSentTo} ${phone}` : checkoutText.privacy}</p>
            {checkoutError && <p className="checkout-error">{checkoutError}</p>}
            <button className="checkout-button" type="submit" disabled={isAuthenticating}>
              {isAuthenticating ? checkoutText.waiting : otpChallengeId ? checkoutText.verify : checkoutText.sendCode} <ArrowRight size={16} />
            </button>
            {otpChallengeId
              ? <button className="continue-shopping" type="button" onClick={resetOtp} disabled={otpResendIn > 0}>
                  {otpResendIn > 0 ? `${checkoutText.resendIn} ${otpResendIn}s` : checkoutText.resend}
                </button>
              : <p className="checkout-demo-note">{checkoutText.smsNote}</p>}
          </form>}

          {checkoutStep === 'shipping' && <form
            className="checkout-form"
            onSubmit={shippingOptions.length
              ? (event) => { event.preventDefault(); void continueToPayment() }
              : submitShippingDetails}
          >
            <p className="checkout-intro">{checkoutText.shippingIntro}</p>

            {shippingOptions.length > 0 ? <>
              <div className="checkout-address-card">
                <div className="checkout-address-head">
                  <span><MapPin size={15} /> {checkoutText.deliverTo}</span>
                  <button type="button" onClick={editShippingAddress}>{checkoutText.editAddress}</button>
                </div>
                <strong>{shippingName}</strong>
                <p>{shippingAddress}, {shippingCity}{shippingPostal ? ` ${shippingPostal}` : ''}</p>
                <p><Mail size={13} /> {shippingEmail} · {shippingPhone}</p>
              </div>

              <fieldset className="checkout-options">
                <legend>{checkoutText.deliveryOptions}</legend>
                {shippingOptions.map((option) => <label key={option.id} className={selectedShippingOptionId === option.id ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="shipping-option"
                    value={option.id}
                    checked={selectedShippingOptionId === option.id}
                    onChange={() => setSelectedShippingOptionId(option.id)}
                  />
                  <span className="checkout-option-name"><Truck size={16} /> {option.name}</span>
                  <strong>{localPrice(shippingAmount(option))}</strong>
                </label>)}
              </fieldset>

              <p className="checkout-hint"><Shield size={15} /> {checkoutText.chooseDelivery}</p>
            </> : <>
              <label htmlFor="ship-name">{checkoutText.fullName}</label>
              <input
                id="ship-name"
                autoComplete="name"
                placeholder={checkoutText.fullNamePlaceholder}
                value={shippingName}
                onChange={(event) => setShippingName(event.target.value)}
                required
              />

              <label htmlFor="ship-phone">{checkoutText.phone}</label>
              <input
                id="ship-phone"
                type="tel"
                inputMode="tel"
                autoComplete="tel"
                placeholder={checkoutText.phonePlaceholder}
                value={shippingPhone}
                onChange={(event) => setShippingPhone(event.target.value)}
                required
              />

              <label htmlFor="ship-email">{checkoutText.email}</label>
              <input
                id="ship-email"
                type="email"
                autoComplete="email"
                placeholder={checkoutText.emailPlaceholder}
                value={shippingEmail}
                onChange={(event) => setShippingEmail(event.target.value)}
                required
              />

              <label htmlFor="ship-address">{checkoutText.address}</label>
              <input
                id="ship-address"
                autoComplete="street-address"
                placeholder={checkoutText.addressPlaceholder}
                value={shippingAddress}
                onChange={(event) => setShippingAddress(event.target.value)}
                required
              />

              <div className="checkout-field-row">
                <div>
                  <label htmlFor="ship-city">{checkoutText.city}</label>
                  <input
                    id="ship-city"
                    autoComplete="address-level2"
                    placeholder={checkoutText.cityPlaceholder}
                    value={shippingCity}
                    onChange={(event) => setShippingCity(event.target.value)}
                    required
                  />
                </div>
                <div>
                  <label htmlFor="ship-postal">{checkoutText.postal}</label>
                  <input
                    id="ship-postal"
                    inputMode="numeric"
                    autoComplete="postal-code"
                    placeholder={checkoutText.postalPlaceholder}
                    value={shippingPostal}
                    onChange={(event) => setShippingPostal(event.target.value)}
                  />
                </div>
              </div>

              <p className="checkout-hint"><MapPin size={15} /> {checkoutText.shippingIntro}</p>
            </>}

            {checkoutError && <p className="checkout-error">{checkoutError}</p>}
            <button className="checkout-button" type="submit" disabled={isPlacingOrder}>
              {isPlacingOrder
                ? checkoutText.waiting
                : shippingOptions.length ? checkoutText.continueToPayment : checkoutText.saveAddress} <ArrowRight size={16} />
            </button>
          </form>}

          {checkoutStep === 'payment' && <div className="checkout-form">
            <p className="checkout-intro">{checkoutText.paymentIntro}</p>

            <div className="checkout-totals">
              <div><span>{t.subtotal}</span><strong>{localPrice(activeCart?.item_subtotal ?? activeCart?.item_total ?? cartSubtotal)}</strong></div>
              <div><span>{checkoutText.delivery}</span><strong>{localPrice(activeCart?.shipping_total ?? 0)}</strong></div>
              <div className="checkout-totals-grand"><span>{checkoutText.total}</span><strong>{localPrice(activeCart?.total ?? cartSubtotal)}</strong></div>
            </div>

            <fieldset className="checkout-options">
              <legend>{checkoutText.paymentTitle}</legend>
              {paymentProviders.map((provider) => <label key={provider.id} className={selectedPaymentProviderId === provider.id ? 'is-selected' : ''}>
                <input
                  type="radio"
                  name="payment-provider"
                  value={provider.id}
                  checked={selectedPaymentProviderId === provider.id}
                  onChange={() => {
                    setSelectedPaymentProviderId(provider.id)
                    paymentSessionRef.current = ''
                  }}
                />
                <span className="checkout-option-name"><CreditCard size={16} /> {paymentLabel(provider.id)}</span>
              </label>)}
            </fieldset>

            {checkoutError && <p className="checkout-error">{checkoutError}</p>}
            <button className="checkout-button" type="button" onClick={() => void placeOrder()} disabled={isPlacingOrder}>
              {isPlacingOrder ? checkoutText.placingOrder : checkoutText.payNow} <LockKeyhole size={15} />
            </button>
          </div>}

          {checkoutStep === 'complete' && <div className="verified-state">
            <span className="verified-icon"><Check size={26} /></span>
            <h3>{checkoutText.orderPlaced}</h3>
            <p>{checkoutText.orderThanks}</p>
            {placedOrder && <div className="order-confirmation">
              <span>{checkoutText.orderNumber}</span>
              <strong>#{placedOrder.display_id ?? placedOrder.id.slice(-6).toUpperCase()}</strong>
              {placedOrder.total != null && <span>{localPrice(placedOrder.total)}</span>}
            </div>}
            <button className="checkout-button" onClick={closeCart}>{t.backShopping} <ArrowRight size={16} /></button>
          </div>}
        </section>
      </div>}
      <footer className="site-footer" id="about"><div className="page-width footer-inner"><a href="#top" className="brand footer-brand"><span className="maxx-mark" aria-hidden="true"><span>MAX</span><i>X</i><b /></span><span className="brand-name">Maxx<span> Moto</span><small>MOTORCYCLE PARTS & ACCESSORIES</small></span></a><p>{t.footerTagline}</p><span>© 2025 Maxx Motorcycle · Myanmar</span></div></footer>
      {notice && <div className="toast" role="status"><span><Check size={16} /></span>{notice}<button onClick={() => setNotice('')} aria-label={t.dismiss}><X size={15} /></button></div>}
      <button className="mobile-help" aria-label={t.contact} onClick={() => setNotice(t.callHelp)}><HelpCircle size={19} /></button>
    </>
  )
}

export default App
