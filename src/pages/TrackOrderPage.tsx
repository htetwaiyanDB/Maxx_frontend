import { useState, type FormEvent } from 'react'
import { ArrowRight, Copy, MessageCircle, Phone, Search, TriangleAlert } from 'lucide-react'
import { trackMaxxOrder } from '../lib/maxx-api'
import { describeError, errorCode } from '../lib/errors'
import { formatDate } from '../lib/format'
import { navigate } from '../lib/router'
import { supportTelLink, supportViberLink } from '../lib/support'
import {
  deliveryStatusLabels,
  fillTemplate,
  orderStatusLabels,
  paymentStatusLabels,
} from '../i18n'
import { regionName } from '../data/myanmar'
import { trackedOrderToView } from '../lib/order-view'
import { useLanguage } from '../contexts/LanguageContext'
import type { MaxxTrackedOrder } from '../types/maxx'
import { DispatchPanel } from '../features/orders/DispatchPanel'
import { OrderTimeline } from '../features/orders/OrderTimeline'

/**
 * Public tracking (B3): order number + the checkout phone number.
 *
 * The backend answers an unknown order and a wrong phone number with the same
 * `ORDER_NOT_FOUND`, so the page never hints that an order number exists. The
 * answer is already redacted (masked phone, region/township only).
 */
export function TrackOrderPage() {
  const { t, language, formatPrice } = useLanguage()
  const [displayId, setDisplayId] = useState('')
  const [phone, setPhone] = useState('')
  const [order, setOrder] = useState<MaxxTrackedOrder | null>(null)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState('')
  const [notFound, setNotFound] = useState(false)
  const [copied, setCopied] = useState(false)

  const copyId = async () => {
    const value = order?.display_id ?? displayId
    if (!value.trim()) return
    try {
      await navigator.clipboard.writeText(value.trim().toUpperCase())
      setCopied(true)
      window.setTimeout(() => setCopied(false), 2000)
    } catch {
      setCopied(false)
    }
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    if (!displayId.trim() || !phone.trim()) {
      setError(t.requiredField)
      return
    }
    setBusy(true)
    setError('')
    setNotFound(false)
    try {
      const found = await trackMaxxOrder({ displayId, phone })
      setOrder(found)
    } catch (caught) {
      if (errorCode(caught) === 'ORDER_NOT_FOUND') {
        setOrder(null)
        setNotFound(true)
      } else {
        setError(describeError(caught, language, t.trackError))
      }
    } finally {
      setBusy(false)
    }
  }

  const reset = () => {
    setOrder(null)
    setNotFound(false)
    setError('')
    setPhone('')
  }

  const view = order ? trackedOrderToView(order) : null

  return (
    <>
      <div className="catalog-heading">
        <a
          href="/orders"
          onClick={(event) => {
            event.preventDefault()
            navigate('/orders')
          }}
        >
          ← {t.orders}
        </a>
        <span className="eyebrow">{t.trackOrder}</span>
        <h1>{t.trackOrderTitle}</h1>
        <p className="catalog-intro">{t.trackOrderIntro}</p>
      </div>

      <section className="track-panel">
        <form className="sign-in-form" onSubmit={submit}>
          <label htmlFor="track-order-id">{t.trackOrderIdLabel}</label>
          <input
            id="track-order-id"
            value={displayId}
            onChange={(event) => setDisplayId(event.target.value)}
            placeholder={t.trackOrderIdPlaceholder}
            autoComplete="off"
            maxLength={40}
            required
          />

          <label htmlFor="track-phone">{t.trackPhoneLabel}</label>
          <input
            id="track-phone"
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            value={phone}
            onChange={(event) => setPhone(event.target.value)}
            placeholder={t.phonePlaceholder}
            maxLength={20}
            required
          />

          <p className="checkout-hint">{t.trackPrivacy}</p>

          <button className="checkout-button" type="submit" disabled={busy}>
            <Search size={15} aria-hidden="true" /> {busy ? t.waiting : t.trackSubmit}
          </button>
        </form>
      </section>

      {error && (
        <>
          <p className="checkout-error" role="alert">
            {error}
          </p>
          <div className="order-actions">
            <button className="continue-shopping" type="button" onClick={() => void copyId()}>
              <Copy size={14} aria-hidden="true" /> {copied ? t.copied : t.trackCopyId}
            </button>
            <a className="support-phone" href={supportTelLink}>
              <Phone size={14} aria-hidden="true" /> {t.contactSupport}
            </a>
            <a className="support-phone" href={supportViberLink}>
              <MessageCircle size={14} aria-hidden="true" /> {t.viberSupport}
            </a>
          </div>
        </>
      )}

      {notFound && (
        <section className="track-panel is-muted" role="status">
          <h2>
            <TriangleAlert size={17} aria-hidden="true" /> {t.trackNotFoundTitle}
          </h2>
          <p>{t.trackNotFoundText}</p>
          <div className="order-actions">
            <button className="continue-shopping" type="button" onClick={() => void copyId()}>
              <Copy size={14} aria-hidden="true" /> {copied ? t.copied : t.trackCopyId}
            </button>
            <a className="support-phone" href={supportTelLink}>
              <Phone size={14} aria-hidden="true" /> {t.contactSupport}
            </a>
            <a className="support-phone" href={supportViberLink}>
              <MessageCircle size={14} aria-hidden="true" /> {t.viberSupport}
            </a>
          </div>
        </section>
      )}

      {order && view && (
        <section className="track-panel" aria-live="polite">
          <header className="track-head">
            <div>
              <span className="eyebrow">{t.trackResultTitle}</span>
              <h2>{order.display_id}</h2>
              <p>
                {t.orderDate}: {formatDate(order.created_at, language)}
              </p>
            </div>
            <strong className="order-detail-total">
              {formatPrice(order.total_amount ?? order.total_mmk)}
            </strong>
          </header>

          <div className="order-statuses">
            <div>
              <span>{t.orderStatusLabel}</span>
              <strong>{orderStatusLabels[language][order.order_status] ?? order.order_status}</strong>
            </div>
            <div>
              <span>{t.paymentStatusLabel}</span>
              <strong>
                {paymentStatusLabels[language][order.payment_status] ?? order.payment_status}
              </strong>
            </div>
            <div>
              <span>{t.deliveryStatusLabel}</span>
              <strong>
                {deliveryStatusLabels[language][order.delivery_status] ?? order.delivery_status}
              </strong>
            </div>
          </div>

          <OrderTimeline
            events={order.timeline}
            orderStatus={order.order_status}
            paymentStatus={order.payment_status}
            deliveryStatus={order.delivery_status}
          />

          <div className="order-detail-grid">
            <section className="order-panel">
              <h2>{t.reviewDelivery}</h2>
              <ul className="detail-list">
                {order.masked_phone && (
                  <li>
                    <span>{t.maskedPhoneLabel}</span>
                    <strong>{order.masked_phone}</strong>
                  </li>
                )}
                <li>
                  <span>{t.trackDestination}</span>
                  <strong>
                    {regionName(order.destination_region, language)} · {order.destination_township}
                  </strong>
                </li>
                <li>
                  <span>{t.orderItemsTitle}</span>
                  <strong>{fillTemplate(t.trackItems, { count: order.item_count })}</strong>
                </li>
              </ul>

              <ul className="review-lines">
                {view.items.map((item) => (
                  <li key={item.key}>
                    <span>
                      {item.title} × {item.quantity}
                    </span>
                  </li>
                ))}
              </ul>
              <p className="checkout-hint">{t.trackPrivacy}</p>
            </section>

            <section className="order-panel">
              <h2>{t.dispatchInfo}</h2>
              <DispatchPanel details={order.dispatch_details} />
            </section>
          </div>

          <div className="order-actions">
            <button className="checkout-button" type="button" onClick={() => void copyId()}>
              <Copy size={15} aria-hidden="true" /> {copied ? t.copied : t.trackCopyId}
            </button>
            <button className="continue-shopping" type="button" onClick={reset}>
              {t.trackReset}
            </button>
            <a className="support-phone" href={supportTelLink}>
              <Phone size={14} aria-hidden="true" /> {t.contactSupport}
            </a>
            <a className="support-phone" href={supportViberLink}>
              <MessageCircle size={14} aria-hidden="true" /> {t.viberSupport}
            </a>
            <a
              className="support-phone"
              href="/orders"
              onClick={(event) => {
                event.preventDefault()
                navigate('/orders')
              }}
            >
              <ArrowRight size={14} aria-hidden="true" /> {t.trackAccountCta}
            </a>
          </div>
        </section>
      )}
    </>
  )
}
