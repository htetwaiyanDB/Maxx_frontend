import { useEffect, useState } from 'react'
import { ArrowRight, Check, Copy, MessageCircle, Phone } from 'lucide-react'
import { getViberHandoff } from '../../lib/maxx-api'
import { navigate } from '../../lib/router'
import { formatDate } from '../../lib/format'
import { supportViberLink } from '../../lib/support'
import type { MaxxPublicOrder, ViberHandoff } from '../../types/maxx'
import { useLanguage } from '../../contexts/LanguageContext'
import {
  deliveryStatusLabels,
  orderStatusLabels,
  paymentStatusLabels,
} from '../../i18n'

type OrderConfirmationProps = {
  order: MaxxPublicOrder
  onClose: () => void
}

/**
 * Confirmation is only rendered after `POST /store/maxx/checkout` returned an
 * order, so the Viber handoff never opens before the order is stored.
 */
export function OrderConfirmation({ order, onClose }: OrderConfirmationProps) {
  const { t, language, formatPrice } = useLanguage()
  const [handoff, setHandoff] = useState<ViberHandoff | null>(null)
  const [handoffError, setHandoffError] = useState('')
  const [copied, setCopied] = useState(false)

  useEffect(() => {
    let cancelled = false
    getViberHandoff(order.display_id)
      .then((value) => {
        if (!cancelled) setHandoff(value)
      })
      .catch(() => {
        if (!cancelled) setHandoffError(t.viberUnavailable)
      })
    return () => {
      cancelled = true
    }
  }, [order.display_id, t.viberUnavailable])

  const copyText = handoff?.copyable_text || order.display_id
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(copyText)
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const statusRow = (label: string, value: string) => (
    <div>
      <span>{label}</span>
      <strong>{value}</strong>
    </div>
  )

  return (
    <div className="verified-state">
      <span className="verified-icon">
        <Check size={26} aria-hidden="true" />
      </span>
      <h3>{t.doneTitle}</h3>
      <p>{t.doneThanks}</p>

      <div className="order-confirmation">
        <span>{t.orderNumber}</span>
        <strong>{order.display_id}</strong>
        <span>{formatPrice(order.total_mmk)}</span>
      </div>

      <div className="checkout-totals">
        <div>
          <span>{t.subtotal}</span>
          <strong>{formatPrice(order.subtotal_mmk)}</strong>
        </div>
        {order.discount_mmk > 0 && (
          <div>
            <span>{t.discount}{order.voucher_code ? ` (${order.voucher_code})` : ''}</span>
            <strong>-{formatPrice(order.discount_mmk)}</strong>
          </div>
        )}
        <div>
          <span>{t.deliveryFee}</span>
          <strong>{order.delivery_fee_mmk > 0 ? formatPrice(order.delivery_fee_mmk) : t.deliveryToConfirm}</strong>
        </div>
        <div className="checkout-totals-grand">
          <span>{t.total}</span>
          <strong>{formatPrice(order.total_mmk)}</strong>
        </div>
        {statusRow(t.orderStatusLabel, orderStatusLabels[language][order.order_status] ?? order.order_status)}
        {statusRow(t.paymentStatusLabel, paymentStatusLabels[language][order.payment_status] ?? order.payment_status)}
        {statusRow(t.deliveryStatusLabel, deliveryStatusLabels[language][order.delivery_status] ?? order.delivery_status)}
        {order.created_at && statusRow(t.orderDate, formatDate(order.created_at, language))}
      </div>

      <div className="confirmation-items">
        <h4>{t.orderItemsTitle}</h4>
        <ul>
          {order.items.map((item) => (
            <li key={`${item.cart_item_id ?? item.title}-${item.variant_id ?? ''}`}>
              <span>
                {item.title} × {item.quantity}
              </span>
              <strong>{formatPrice(item.line_total_mmk)}</strong>
            </li>
          ))}
        </ul>
      </div>

      <p className="checkout-hint">{t.deliveryConfirmNotice}</p>

      {['pending', 'awaiting_customer_confirmation', 'awaiting_payment'].includes(order.order_status) && (
        <div className="confirmation-waiting">
          <h4>{t.awaitingConfirmTitle}</h4>
          <p>{t.awaitingConfirmText}</p>
          <p>{t.awaitingConfirmViber}</p>
        </div>
      )}

      <div className="confirmation-actions">
        <button type="button" className="checkout-button" onClick={() => void copy()}>
          <Copy size={15} aria-hidden="true" /> {copied ? t.copied : t.copyOrderId}
        </button>

        {handoff?.viber_enabled && handoff.viber_deep_link ? (
          <a className="checkout-button is-viber" href={handoff.viber_deep_link} target="_blank" rel="noreferrer">
            <MessageCircle size={16} aria-hidden="true" /> {t.openViber}
          </a>
        ) : (
          <>
            <p className="checkout-hint" role="status">
              {handoffError || handoff?.fallback_message || t.viberUnavailable}
            </p>
            <a className="continue-shopping" href={supportViberLink}>
              <MessageCircle size={14} aria-hidden="true" /> {t.reopenViber}
            </a>
          </>
        )}

        {handoff?.support_phone && (
          <a className="continue-shopping" href={`tel:${handoff.support_phone}`}>
            <Phone size={14} aria-hidden="true" /> {handoff.support_phone} · {handoff.support_hours}
          </a>
        )}
      </div>

      <p className="checkout-hint">{t.confirmationSavedNote}</p>
      <p className="checkout-hint">{t.viberHint}</p>
      <p className="checkout-hint">{t.nextStepsText}</p>

      <button
        className="continue-shopping"
        type="button"
        onClick={() => {
          onClose()
          navigate(`/orders/${order.id}`)
        }}
      >
        {t.viewOrders} <ArrowRight size={15} aria-hidden="true" />
      </button>
    </div>
  )
}
