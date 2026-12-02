import { Check, ChevronDown } from 'lucide-react'
import { formatDate } from '../../lib/format'
import {
  customerStageLabels,
  deliveryStatusLabels,
  orderStatusLabels,
  paymentStatusLabels,
  timelineStageLabel,
} from '../../i18n'
import { customerProgress, deriveTimelineStage } from '../../lib/order-view'
import { useLanguage } from '../../contexts/LanguageContext'
import type { MaxxTimelineEvent } from '../../types/maxx'

/**
 * Customer order progress: four stages, not the twelve back-office ones.
 *
 * The shop still records every internal step (payment verification, packing,
 * gate hand-off) and the backend still projects them into `timeline`. Those
 * rows, plus the raw order/payment/delivery statuses, live in the expandable
 * history below the track, so the main screen stays readable without hiding
 * anything from a customer who wants the detail.
 */
export function OrderTimeline({
  events,
  orderStatus,
  paymentStatus,
  deliveryStatus,
}: {
  events: MaxxTimelineEvent[]
  orderStatus: string
  paymentStatus: string
  deliveryStatus: string
}) {
  const { t, language } = useLanguage()
  const fallback = deriveTimelineStage({ orderStatus, paymentStatus, deliveryStatus })
  const progress = customerProgress(events, fallback)
  const complete = progress.current === 'completed'
  const history = [...events].reverse()

  const statusRows = [
    {
      key: 'order',
      label: t.orderStatusLabel,
      value: orderStatusLabels[language][orderStatus] ?? orderStatus,
    },
    {
      key: 'payment',
      label: t.paymentStatusLabel,
      value: paymentStatusLabels[language][paymentStatus] ?? paymentStatus,
    },
    {
      key: 'delivery',
      label: t.deliveryStatusLabel,
      value: deliveryStatusLabels[language][deliveryStatus] ?? deliveryStatus,
    },
  ].filter((row) => Boolean(row.value))

  return (
    <section className="order-progress" aria-label={t.orderTimelineTitle}>
      <div className="order-progress-head">
        <h2>{t.orderTimelineTitle}</h2>
        {progress.cancelled && (
          <span className="stage-pill is-cancelled">{timelineStageLabel('cancelled', language)}</span>
        )}
      </div>

      <ol className="stage-track">
        {progress.stages.map((stage, index) => {
          const done = index < progress.activeIndex || (index === progress.activeIndex && complete)
          const active = index === progress.activeIndex && !complete
          const className = [
            done ? 'is-done' : '',
            active ? (progress.cancelled ? 'is-active is-cancelled' : 'is-active') : '',
          ]
            .filter(Boolean)
            .join(' ')

          return (
            <li key={stage} className={className} aria-current={active ? 'step' : undefined}>
              <span className="stage-dot" aria-hidden="true">
                {done ? <Check size={13} /> : index + 1}
              </span>
              <span className="stage-label">{customerStageLabels[language][stage]}</span>
            </li>
          )
        })}
      </ol>

      <details className="order-history">
        <summary>
          <ChevronDown size={15} className="history-chevron" aria-hidden="true" />
          <span>{t.orderHistoryShow}</span>
        </summary>
        <div className="order-history-body">
          <ul className="detail-list">
            {statusRows.map((row) => (
              <li key={row.key}>
                <span>{row.label}</span>
                <strong>{row.value}</strong>
              </li>
            ))}
          </ul>

          {history.length ? (
            <ol className="history-events">
              {history.map((event, index) => (
                <li key={`${event.action}-${index}`}>
                  <span>{timelineStageLabel(event.stage, language)}</span>
                  {event.note && <strong>{event.note}</strong>}
                  {event.occurred_at && <small>{formatDate(event.occurred_at, language)}</small>}
                </li>
              ))}
            </ol>
          ) : (
            <p className="filter-note">{t.timelineEmpty}</p>
          )}

          <p className="filter-note">{t.orderHistoryHint}</p>
        </div>
      </details>
    </section>
  )
}
