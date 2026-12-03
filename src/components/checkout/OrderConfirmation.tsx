import { useEffect, useState } from 'react'
import { ArrowRight, Check, Copy, Download, MessageCircle, Phone } from 'lucide-react'
import { getViberHandoff } from '../../lib/maxx-api'
import { navigate } from '../../lib/router'
import { formatDate } from '../../lib/format'
import { supportViberLink } from '../../lib/support'
import { downloadPaySlipImage, type PaySlipStatus, type PaySlipTone } from '../../lib/pay-slip'
import { regionName } from '../../data/myanmar'
import type { MaxxPublicOrder, ViberHandoff } from '../../types/maxx'
import { useLanguage } from '../../contexts/LanguageContext'
import { deliveryStatusLabels, orderStatusLabels, paymentStatusLabels } from '../../i18n'

type OrderConfirmationProps = {
  order: MaxxPublicOrder
  onClose: () => void
}

const TONE_OK = ['confirmed', 'preparing', 'packed', 'dispatched', 'completed', 'paid', 'delivered', 'delivered_collected']
const TONE_BAD = ['cancelled', 'expired', 'returned', 'payment_rejected', 'failed']

/** Green for settled states, red for dead ends, amber for anything in progress. */
const toneOf = (value: string): PaySlipTone => {
  if (TONE_OK.includes(value)) return 'ok'
  if (TONE_BAD.includes(value)) return 'bad'
  return 'wait'
}

/**
 * Confirmation is only rendered after `POST /store/maxx/checkout` returned an
 * order, so the Viber handoff never opens before the order is stored.
 *
 * The receipt on screen and the downloadable pay slip are built from the same
 * order snapshot, so the file a customer hands the shop always matches the
 * drawer.
 */
export function OrderConfirmation({ order, onClose }: OrderConfirmationProps) {
  const { t, language, formatPrice } = useLanguage()
  const [handoff, setHandoff] = useState<ViberHandoff | null>(null)
  const [handoffError, setHandoffError] = useState('')
  const [copied, setCopied] = useState(false)
  const [isDownloading, setIsDownloading] = useState(false)
  const [downloadNote, setDownloadNote] = useState('')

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

  const deliveryLabel = order.delivery_preference === 'bus_gate' ? t.deliveryBusGate : t.deliveryDirect
  const orderStatus = orderStatusLabels[language][order.order_status] ?? order.order_status
  const paymentStatus = paymentStatusLabels[language][order.payment_status] ?? order.payment_status
  const deliveryStatus = deliveryStatusLabels[language][order.delivery_status] ?? order.delivery_status
  const orderDate = formatDate(order.created_at, language)
  const place = `${regionName(order.region, language)} · ${order.township}`

  const statuses: PaySlipStatus[] = [
    { label: t.orderStatusLabel, value: orderStatus, tone: toneOf(order.order_status) },
    { label: t.paymentStatusLabel, value: paymentStatus, tone: toneOf(order.payment_status) },
    { label: t.deliveryStatusLabel, value: deliveryStatus, tone: toneOf(order.delivery_status) },
  ]

  const itemLines = order.items.map((item) => ({
    title: item.title,
    meta: [item.variant_title ?? '', item.sku ? `SKU ${item.sku}` : '', `× ${item.quantity}`]
      .filter(Boolean)
      .join(' · '),
    amount: formatPrice(item.line_total_mmk),
  }))

  const download = async () => {
    if (isDownloading) return
    setIsDownloading(true)
    setDownloadNote('')
    try {
      await downloadPaySlipImage({
        brand: 'MAXX MOTO',
        brandSub: 'Motorcycle parts & accessories',
        title: t.paySlipTitle,
        fileName: `MAXX-${order.display_id}.png`,
        meta: [
          { label: t.orderNumber, value: order.display_id },
          ...(order.created_at ? [{ label: t.orderDate, value: orderDate }] : []),
          { label: t.reviewCustomer, value: order.customer_name },
          { label: t.phoneLabel, value: order.phone_number },
          { label: t.regionLabel, value: place },
          { label: t.deliveryTitle, value: deliveryLabel },
        ],
        itemsTitle: t.orderItemsTitle,
        itemsCountLabel: `${order.items.length} ${order.items.length === 1 ? t.item : t.items}`,
        lines: itemLines,
        totals: [
          { label: t.subtotal, value: formatPrice(order.subtotal_mmk) },
          ...(order.discount_mmk > 0
            ? [
                {
                  label: order.voucher_code ? `${t.discount} (${order.voucher_code})` : t.discount,
                  value: `-${formatPrice(order.discount_mmk)}`,
                },
              ]
            : []),
          {
            label: t.deliveryFee,
            value: order.delivery_fee_mmk > 0 ? formatPrice(order.delivery_fee_mmk) : t.deliveryToConfirm,
          },
          { label: t.total, value: formatPrice(order.total_mmk), emphasis: true },
        ],
        statusTitle: t.statusTitle,
        statuses,
        note: t.deliveryConfirmNotice,
        footer: [t.paySlipSaveNote, handoff?.support_phone ?? ''].filter(Boolean).join(' · '),
      })
      setDownloadNote(t.paySlipDownloaded)
    } catch {
      setDownloadNote(t.paySlipError)
    } finally {
      setIsDownloading(false)
    }
  }

  const viberReady = Boolean(handoff?.viber_enabled && handoff.viber_deep_link)

  return (
    <div className="confirmation">
      <div className="confirmation-hero">
        <span className="confirmation-check">
          <Check size={24} aria-hidden="true" />
        </span>
        <h3>{t.doneTitle}</h3>
        <p>{t.doneThanks}</p>
      </div>

      <article className="pay-slip" aria-label={t.paySlipTitle}>
        <header className="pay-slip-head">
          <div className="pay-slip-identity">
            <img className="pay-slip-logo" src={`${import.meta.env.BASE_URL}maxx-logo.png`} alt="Maxx Moto" />
            <div>
              <span className="pay-slip-brand">MAXX MOTO</span>
              <span className="pay-slip-brand-sub">MOTORCYCLE PARTS &amp; ACCESSORIES</span>
            </div>
          </div>
          <span className="pay-slip-tag">{t.paySlipTitle}</span>
        </header>

        <div className="pay-slip-meta">
          <div>
            <span>{t.orderNumber}</span>
            <strong>{order.display_id}</strong>
          </div>
          {order.created_at && (
            <div>
              <span>{t.orderDate}</span>
              <strong>{orderDate}</strong>
            </div>
          )}
          <div>
            <span>{t.reviewCustomer}</span>
            <strong>{order.customer_name}</strong>
          </div>
          <div>
            <span>{t.phoneLabel}</span>
            <strong>{order.phone_number}</strong>
          </div>
          <div>
            <span>{t.regionLabel}</span>
            <strong>{place}</strong>
          </div>
          <div>
            <span>{t.deliveryTitle}</span>
            <strong>{deliveryLabel}</strong>
          </div>
        </div>

        <div className="pay-slip-block-title">
          <span>{t.orderItemsTitle}</span>
          <span>
            {order.items.length} {order.items.length === 1 ? t.item : t.items}
          </span>
        </div>
        <ul className="pay-slip-items">
          {order.items.map((item, index) => (
            <li key={`${item.cart_item_id ?? item.title}-${item.variant_id ?? ''}-${index}`}>
              <span className="pay-slip-item-title">{item.title}</span>
              <strong className="pay-slip-item-amount">{formatPrice(item.line_total_mmk)}</strong>
              <span className="pay-slip-item-meta">
                {[item.variant_title, item.sku ? `SKU ${item.sku}` : '', `× ${item.quantity}`]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </li>
          ))}
        </ul>

        <div className="pay-slip-totals">
          <div>
            <span>{t.subtotal}</span>
            <strong>{formatPrice(order.subtotal_mmk)}</strong>
          </div>
          {order.discount_mmk > 0 && (
            <div>
              <span>
                {t.discount}
                {order.voucher_code ? ` (${order.voucher_code})` : ''}
              </span>
              <strong>-{formatPrice(order.discount_mmk)}</strong>
            </div>
          )}
          <div>
            <span>{t.deliveryFee}</span>
            <strong>{order.delivery_fee_mmk > 0 ? formatPrice(order.delivery_fee_mmk) : t.deliveryToConfirm}</strong>
          </div>
          <div className="pay-slip-total">
            <span>{t.total}</span>
            <strong>{formatPrice(order.total_mmk)}</strong>
          </div>
        </div>

        <div className="pay-slip-status">
          {statuses.map((status) => (
            <div key={status.label}>
              <span>{status.label}</span>
              <em className={`pay-slip-chip is-${status.tone}`}>{status.value}</em>
            </div>
          ))}
        </div>

        <p className="pay-slip-note">{t.deliveryConfirmNotice}</p>
      </article>

      <div className="confirmation-actions">
        <button
          className="checkout-button is-dark"
          type="button"
          onClick={() => void download()}
          disabled={isDownloading}
        >
          <Download size={16} aria-hidden="true" />
          {isDownloading ? t.downloadingPaySlip : t.downloadPaySlip}
        </button>
        {downloadNote && (
          <p className="confirmation-note" role="status">
            {downloadNote}
          </p>
        )}

        {viberReady ? (
          <a className="checkout-button is-viber" href={handoff?.viber_deep_link ?? '#'} target="_blank" rel="noreferrer">
            <MessageCircle size={16} aria-hidden="true" /> {t.openViber}
          </a>
        ) : (
          <a className="ghost-button" href={supportViberLink}>
            <MessageCircle size={15} aria-hidden="true" /> {t.reopenViber}
          </a>
        )}

        <div className="confirmation-secondary">
          <button className="ghost-button" type="button" onClick={() => void copy()}>
            <Copy size={14} aria-hidden="true" /> {copied ? t.copied : t.copyOrderId}
          </button>
          {handoff?.support_phone && (
            <a className="ghost-button" href={`tel:${handoff.support_phone}`}>
              <Phone size={14} aria-hidden="true" /> {handoff.support_phone}
            </a>
          )}
        </div>

        {!viberReady && (
          <p className="checkout-hint" role="status">
            {handoffError || handoff?.fallback_message || t.viberUnavailable}
          </p>
        )}
      </div>

      {['pending', 'awaiting_customer_confirmation', 'awaiting_payment'].includes(order.order_status) && (
        <div className="confirmation-waiting">
          <h4>{t.awaitingConfirmTitle}</h4>
          <p>{t.awaitingConfirmText}</p>
          <p>{t.awaitingConfirmViber}</p>
        </div>
      )}

      <div className="confirmation-steps">
        <h4>{t.nextSteps}</h4>
        <p>{t.nextStepsText}</p>
        {viberReady && <p>{t.viberHint}</p>}
      </div>

      <p className="confirmation-saved">{t.confirmationSavedNote}</p>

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
