import { useEffect, useState } from 'react'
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

  return (
    <div className={variant === 'cart' ? 'cart-totals pricing-breakdown' : 'checkout-totals pricing-breakdown'} aria-live="polite">
      {variant === 'cart' && <h3 className="pricing-breakdown-heading">{t.reviewTotals}</h3>}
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
      <div className={variant === 'cart' ? 'pricing-row cart-summary-total' : 'pricing-row checkout-totals-grand'}>
        <span>{t.payableTotal}</span>
        <strong>{formatPrice(cart.total)}</strong>
      </div>
      {taxAlreadyInItemPrices && <p className="pricing-tax-note">{t.taxIncludedInPrices}</p>}
    </div>
  )
}
