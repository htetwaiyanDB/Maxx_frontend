import { useEffect, useState } from 'react'
import { ChevronDown } from 'lucide-react'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { fillTemplate } from '../../i18n'
import { deriveCartPricing } from '../../lib/cart-pricing'
import { getAuthToken, getCartTaxBreakdown } from '../../lib/maxx-api'

type Props = { variant: 'cart' | 'checkout' }

/** Match the displayed rows to the server total before describing tax as an added charge. */
export function CartPriceBreakdown({ variant }: Props) {
  const cart = useCart()
  const { t, formatPrice } = useLanguage()
  const tax = Number(cart.cart?.tax_total ?? 0)
  const shipping = Number(cart.cart?.shipping_total ?? 0)
  const baseSubtotal = Number(cart.cart?.item_subtotal ?? cart.cart?.subtotal ?? 0)
  const baseTotal = Number(cart.cart?.total ?? 0)
  const baseDiscount = Number(cart.cart?.discount_total ?? 0)
  const quotedVoucher = cart.voucherStatus === 'valid' || cart.voucherStatus === 'preview'
  const { showTax, itemAmount } = deriveCartPricing({
    baseSubtotal, tax, shipping, baseDiscount, baseTotal,
    displayDiscount: cart.discountTotal, displayTotal: cart.total,
  })
  const cartId = cart.cart?.id ?? ''
  const taxKey = showTax ? JSON.stringify([
    cartId, baseSubtotal, tax, baseTotal,
    cart.cart?.items?.map((item) => [item.id, item.variant_id, item.quantity, item.unit_price]),
  ]) : ''
  const [confirmedRate, setConfirmedRate] = useState<{ key: string; value: number } | null>(null)

  useEffect(() => {
    if (!taxKey || !cartId) return
    let cancelled = false
    void getCartTaxBreakdown(cartId, getAuthToken() ?? undefined).then((breakdown) => {
      const rate = Number(breakdown.rate_percent)
      if (!cancelled && breakdown.cart_id === cartId &&
        Math.abs(Number(breakdown.subtotal_mmk) - baseSubtotal) < 1 &&
        Math.abs(Number(breakdown.tax_total_mmk) - tax) < 1 &&
        Math.abs(Number(breakdown.total_mmk) - baseTotal) < 1 &&
        breakdown.rate_percent != null && Number.isFinite(rate) && rate > 0 && rate <= 100) {
        setConfirmedRate({ key: taxKey, value: rate })
      }
    }).catch(() => {
      // Older backends do not provide the rate yet; the tax amount remains visible.
    })
    return () => { cancelled = true }
  }, [baseSubtotal, baseTotal, cartId, tax, taxKey])

  const taxLabel = confirmedRate?.key === taxKey
    ? fillTemplate(t.taxWithRate, { rate: confirmedRate.value.toLocaleString('en-US', { maximumFractionDigits: 2 }) })
    : t.tax
  const displayedItemAmount = cart.lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0)
  const taxAlreadyInItemPrices = showTax && Math.abs(displayedItemAmount - (baseSubtotal + tax)) < 1

  const breakdown = (
    <div className={variant === 'cart' ? 'cart-totals pricing-breakdown' : 'checkout-totals pricing-breakdown'} aria-live="polite">
      <div className="pricing-row">
        <span>{showTax ? t.subtotalExcludingTax : t.itemPrices}</span>
        <strong>{formatPrice(itemAmount)}</strong>
      </div>
      {showTax && (
        <div className="pricing-row">
          <span>{taxLabel}</span>
          <strong>+{formatPrice(tax)}</strong>
        </div>
      )}
      {cart.discountTotal > 0 && (
        <div className="pricing-row cart-discount-row">
          <span>{quotedVoucher ? t.voucherDiscount : t.discount}</span>
          <strong>-{formatPrice(cart.discountTotal)}</strong>
        </div>
      )}
      <div className="pricing-row cart-delivery-row">
        <span>{t.deliveryFee}</span>
        <strong>{shipping > 0 ? `+${formatPrice(shipping)}` : t.deliveryToConfirm}</strong>
      </div>
      {variant === 'checkout' && (
        <div className="pricing-row checkout-totals-grand">
          <span>{t.payableTotal}</span>
          <strong>{formatPrice(cart.total)}</strong>
        </div>
      )}
      {taxAlreadyInItemPrices && <p className="pricing-tax-note">{variant === 'cart' ? t.taxIncludedBrief : t.taxIncludedInPrices}</p>}
    </div>
  )

  if (variant === 'checkout') return breakdown

  const compactTax = showTax ? `${taxLabel} ${taxAlreadyInItemPrices ? t.taxIncludedSuffix : t.taxCalculatedSuffix}` : ''
  const compactDelivery = shipping > 0 ? `${t.deliveryFee} +${formatPrice(shipping)}` : `${t.deliveryFee} ${t.deliveryToConfirm}`

  return (
    <div className="cart-price-compact">
      <div className="cart-price-payable" aria-live="polite">
        <span>{shipping > 0 ? t.payableTotal : t.itemPayableTotal}</span>
        <strong>{formatPrice(cart.total)}</strong>
      </div>
      <p className="cart-price-note">
        {compactTax && <><span>{compactTax}</span><span aria-hidden="true"> · </span></>}
        <span>{compactDelivery}</span>
      </p>
      <details className="cart-price-details">
        <summary>
          <span className="cart-price-details-closed">{t.pricingDetailsShow}</span>
          <span className="cart-price-details-open">{t.pricingDetailsHide}</span>
          <ChevronDown size={17} aria-hidden="true" />
        </summary>
        {breakdown}
      </details>
    </div>
  )
}
