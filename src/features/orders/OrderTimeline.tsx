import { formatDate } from '../../lib/format'
import { timelineStageLabel } from '../../i18n'
import { deriveTimelineStage, timelineProgress } from '../../lib/order-view'
import { useLanguage } from '../../contexts/LanguageContext'
import type { MaxxTimelineEvent } from '../../types/maxx'

/**
 * The twelve customer-facing stages of requirement §5.1.
 *
 * The backend already projects staff audit rows into `timeline` events, so this
 * component never guesses what happened: it marks the stages that were reached
 * and shows the notes (for example a cancellation reason) next to them.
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
  const progress = timelineProgress(events, fallback)
  const noted = events.filter((event) => Boolean(event.note))

  return (
    <section className="order-timeline-panel" aria-label={t.orderTimelineTitle}>
      <h2>{t.orderTimelineTitle}</h2>
      <ol className={progress.cancelled ? 'order-timeline is-cancelled' : 'order-timeline'}>
        {progress.stages.map((stage, index) => (
          <li
            key={stage}
            className={
              index < progress.activeIndex ? 'is-done' : index === progress.activeIndex ? 'is-active' : ''
            }
          >
            <span>{index + 1}</span>
            {timelineStageLabel(stage, language)}
          </li>
        ))}
      </ol>
      <p className="filter-note">{t.orderTimelineNote}</p>

      {noted.length > 0 && (
        <ul className="timeline-notes">
          {noted.map((event, index) => (
            <li key={`${event.action}-${index}`}>
              <span>{timelineStageLabel(event.stage, language)}</span>
              <strong>{event.note}</strong>
              {event.occurred_at && <small>{formatDate(event.occurred_at, language)}</small>}
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
