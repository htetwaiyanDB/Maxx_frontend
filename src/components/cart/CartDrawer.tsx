import { useEffect, useRef, useState } from 'react'
import { ArrowRight, Check, ChevronDown, ShoppingCart, Tag, Trash2, X } from 'lucide-react'
import type { MaxxPublicOrder } from '../../types/maxx'
import { navigate } from '../../lib/router'
import { fillTemplate, productOptionLabel } from '../../i18n'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { ConfirmDialog } from '../common/ConfirmDialog'
import { EmptyState, InlineLoader } from '../common/States'
import { QuantityStepper } from '../common/QuantityStepper'
import { CheckoutFlow } from '../checkout/CheckoutFlow'
import { OrderConfirmation } from '../checkout/OrderConfirmation'

export function CartDrawer() {
  const { t, language, formatPrice } = useLanguage()
  const cart = useCart()
  const [completed, setCompleted] = useState<MaxxPublicOrder | null>(null)
  const [pendingRemoval, setPendingRemoval] = useState<string | null>(null)
  const [voucherInput, setVoucherInput] = useState('')
  const closeRef = useRef<HTMLButtonElement | null>(null)
  const drawerRef = useRef<HTMLElement | null>(null)
  const { isOpen, closeCart } = cart

  useEffect(() => {
    if (!isOpen) return
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null
    const previousOverflow = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    closeRef.current?.focus()
    return () => {
      document.body.style.overflow = previousOverflow
      previousFocus?.focus()
    }
  }, [isOpen])

  useEffect(() => {
    if (!isOpen) return
    const onKeyDown = (event: KeyboardEvent) => {
      if (pendingRemoval) return
      if (event.key === 'Escape') closeCart()
      if (event.key !== 'Tab') return
      const focusable = drawerRef.current?.querySelectorAll<HTMLElement>('a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])')
      if (!focusable?.length) return
      const first = focusable[0]
      const last = focusable[focusable.length - 1]
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault()
        last.focus()
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault()
        first.focus()
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [isOpen, closeCart, pendingRemoval])

  if (!isOpen) return null

  const title = cart.view === 'done' ? t.paySlipTitle : cart.view === 'checkout' ? t.checkoutTitle : t.cartTitle

  const close = () => {
    closeCart()
    setVoucherInput('')
  }

  return (
    <div className="cart-layer">
      <button className="cart-scrim" aria-label={t.closeCart} onClick={close} type="button" />
      <section className="cart-drawer" role="dialog" aria-modal="true" aria-labelledby="cart-title" ref={drawerRef}>
        <div className="cart-drawer-head">
          {cart.view === 'checkout' && (
            <button className="drawer-back" onClick={() => cart.setView('cart')} aria-label={t.goBack} type="button">
              <ArrowRight size={17} aria-hidden="true" />
            </button>
          )}
          <div>
            <span className="eyebrow">{t.maxxCheckout}</span>
            <h2 id="cart-title">{title}</h2>
          </div>
          <button className="drawer-close" onClick={close} aria-label={t.closeCart} ref={closeRef} type="button">
            <X size={19} aria-hidden="true" />
          </button>
        </div>

        {cart.view === 'cart' && (
          <>
            {cart.error && <p className="cart-stock-warning cart-error" role="alert">{cart.error}</p>}
            {cart.isLoading ? (
              <InlineLoader label={t.loading} />
            ) : cart.lines.length === 0 ? (
              <EmptyState
                icon={<ShoppingCart size={24} aria-hidden="true" />}
                title={t.cartEmptyTitle}
                text={t.cartEmptyText}
                actionLabel={t.continueShopping}
                onAction={() => {
                  close()
                  navigate('/products')
                }}
              />
            ) : (
              <>
                <div className="cart-items-label">
                  {cart.itemCount} {cart.itemCount === 1 ? t.item : t.items} · {t.cartTitle.toUpperCase()}
                </div>
                <div className="cart-items">
                  {cart.lines.map((line) => {
                    const outOfStock = line.inventoryQuantity != null && line.quantity > line.inventoryQuantity
                    return (
                      <article className="cart-item" key={line.id}>
                        {line.thumbnail ? (
                          <img src={line.thumbnail} alt="" loading="lazy" />
                        ) : (
                          <span className="cart-item-placeholder" aria-hidden="true" />
                        )}
                        <div className="cart-item-copy">
                          <span>
                            {line.sku ? `SKU ${line.sku}` : ''}
                            {line.sku && line.variantTitle ? ' · ' : ''}
                            {line.variantTitle ? productOptionLabel(line.variantTitle, language) : ''}
                          </span>
                          <h3>{line.productTitle}</h3>
                          <strong>{formatPrice(line.unitPrice)}</strong>
                          {line.quantity > 1 && <span className="cart-line-total">{formatPrice(line.lineTotal)}</span>}
                          {outOfStock && (
                            <p className="cart-stock-warning" role="alert">
                              {fillTemplate(t.lineStockLeft, { count: line.inventoryQuantity ?? 0 })}
                            </p>
                          )}
                          <div className="cart-line-actions">
                            <QuantityStepper
                              value={line.quantity}
                              onChange={(quantity) => void cart.setQuantity(line.id, quantity)}
                              max={line.inventoryQuantity != null ? Math.max(line.inventoryQuantity, 1) : 99}
                              disabled={cart.isBusy}
                              label={t.quantity}
                              decreaseLabel={t.remove}
                              increaseLabel={t.addToCart}
                            />
                            <button
                              type="button"
                              className="remove-item"
                              onClick={() => setPendingRemoval(line.id)}
                              aria-label={`${t.remove} ${line.productTitle}`}
                            >
                              <Trash2 size={13} aria-hidden="true" /> {t.remove}
                            </button>
                          </div>
                        </div>
                      </article>
                    )
                  })}
                </div>

                <div className="cart-summary">
                  <details className="cart-voucher">
                    <summary>
                      <span><Tag size={15} aria-hidden="true" /> {t.voucherLabel}</span>
                      <span className="cart-voucher-status">{cart.voucherCode || t.voucherPlaceholder}</span>
                      <ChevronDown size={16} aria-hidden="true" />
                    </summary>
                    <div className="cart-voucher-content">
                      <form
                        className="voucher-form"
                        onSubmit={(event) => {
                          event.preventDefault()
                          cart.setVoucherCode(voucherInput)
                          setVoucherInput('')
                        }}
                      >
                        <input
                          id="voucher-code"
                          aria-label={t.voucherLabel}
                          value={voucherInput}
                          onChange={(event) => setVoucherInput(event.target.value)}
                          placeholder={t.voucherPlaceholder}
                          autoComplete="off"
                          maxLength={60}
                        />
                        <button type="submit" aria-label={t.applyVoucher}>
                          {t.applyVoucher}
                        </button>
                      </form>
                      {cart.voucherCode && (
                        <p className="voucher-pending">
                          {cart.voucherStatus === 'valid'
                            ? fillTemplate(t.voucherApplied, { code: cart.voucherCode })
                            : cart.voucherStatus === 'preview'
                              ? fillTemplate(t.voucherPreview, { code: cart.voucherCode })
                            : cart.voucherStatus === 'checking' ? t.voucherChecking : cart.voucherCode}{' '}
                          <button type="button" onClick={() => cart.setVoucherCode('')}>
                            {t.removeVoucher}
                          </button>
                        </p>
                      )}
                      {cart.voucherError && <p className="cart-stock-warning cart-error" role="alert">{cart.voucherError}</p>}
                      {cart.voucherStatus === 'preview' && <p className="cart-voucher-hint">{t.voucherAuthRequired}</p>}
                      {(cart.voucherStatus === 'valid' || cart.voucherStatus === 'preview') &&
                        <p className="cart-voucher-hint">{cart.voucherHint}</p>}
                    </div>
                  </details>

                  <div className="cart-totals" aria-live="polite">
                    <div><span>{t.subtotal}</span><strong>{formatPrice(cart.subtotal)}</strong></div>
                    {(cart.discountTotal > 0 || cart.voucherStatus === 'valid' || cart.voucherStatus === 'preview') && (
                      <div className="cart-discount-row"><span>{t.discount}</span><strong>-{formatPrice(cart.discountTotal)}</strong></div>
                    )}
                    <div className="cart-delivery-row"><span>{t.deliveryFee}</span><strong>{t.deliveryToConfirm}</strong></div>
                    <div className="cart-summary-total"><span>{t.payableTotal}</span><strong>{formatPrice(cart.total)}</strong></div>
                  </div>
                  <div className="cart-summary-actions">
                    <button
                      className="checkout-button"
                      type="button"
                      disabled={cart.isBusy || cart.voucherStatus === 'checking'}
                      onClick={() => cart.setView('checkout')}
                    >
                      {t.checkout} <ArrowRight size={16} aria-hidden="true" />
                    </button>
                    <button className="continue-shopping" type="button" onClick={close}>
                      {t.continueShopping}
                    </button>
                  </div>
                </div>
              </>
            )}
          </>
        )}

        {cart.view === 'checkout' && (
          <CheckoutFlow
            onCompleted={(order) => {
              setCompleted(order)
              cart.resetAfterOrder()
            }}
          />
        )}

        {cart.view === 'done' && completed && (
          <OrderConfirmation
            order={completed}
            onClose={() => {
              setCompleted(null)
              close()
            }}
          />
        )}

        {cart.view === 'done' && !completed && (
          <EmptyState
            icon={<Check size={22} aria-hidden="true" />}
            title={t.ordersEmpty}
            text={t.ordersEmptyText}
            actionLabel={t.ordersTitle}
            onAction={() => {
              close()
              navigate('/orders')
            }}
          />
        )}

        <ConfirmDialog
          open={Boolean(pendingRemoval)}
          title={t.removeConfirmTitle}
          text={t.removeConfirmText}
          confirmLabel={t.remove}
          cancelLabel={t.cancel}
          onCancel={() => setPendingRemoval(null)}
          onConfirm={() => {
            const lineId = pendingRemoval
            setPendingRemoval(null)
            if (lineId) void cart.removeLine(lineId)
          }}
        />
      </section>
    </div>
  )
}
