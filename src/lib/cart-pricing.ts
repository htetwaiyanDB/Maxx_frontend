type CartPricingInput = {
  baseSubtotal: number
  tax: number
  shipping: number
  baseDiscount: number
  baseTotal: number
  displayDiscount: number
  displayTotal: number
}

/** Voucher quotes use tax-inclusive prices; the underlying cart holds the tax split. */
export function deriveCartPricing(input: CartPricingInput) {
  const { baseSubtotal, tax, shipping, baseDiscount, baseTotal, displayDiscount, displayTotal } = input
  const showTax = tax > 0 && [baseSubtotal, tax, shipping, baseDiscount, baseTotal, displayDiscount, displayTotal]
    .every(Number.isFinite) &&
    Math.abs(baseSubtotal + tax + shipping - baseDiscount - baseTotal) < 1 &&
    Math.abs(baseSubtotal + tax + shipping - displayDiscount - displayTotal) < 1

  return {
    showTax,
    itemAmount: showTax ? baseSubtotal : displayTotal + displayDiscount - shipping,
  }
}
