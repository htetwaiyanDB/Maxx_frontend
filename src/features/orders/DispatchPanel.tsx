import { ExternalLink, ImageOff } from 'lucide-react'
import { formatDate } from '../../lib/format'
import { dispatchRows, receiptUrl } from '../../lib/order-view'
import { useLanguage } from '../../contexts/LanguageContext'
import type { MaxxDispatchDetails } from '../../types/maxx'

/**
 * Bus-gate / rider dispatch data, including the consignment receipt image the
 * admin dispatch route requires for a gate hand-off. The receipt is only linked
 * when it is an http(s) URL, so a bad value never becomes a `javascript:` link.
 */
export function DispatchPanel({ details }: { details: MaxxDispatchDetails | null }) {
  const { t, language } = useLanguage()
  const rows = dispatchRows(details)
  const receipt = receiptUrl(details)

  if (!rows.length && !receipt) return <p className="filter-note">{t.dispatchEmpty}</p>

  const labels: Record<string, string> = {
    transport_company: t.transportLabel,
    bus_gate: t.deliveryBusGate,
    gate_branch: t.gateBranchLabel,
    waybill_number: t.waybillLabel,
    receiver_name: t.receiverLabel,
    courier_or_rider_name: t.courierLabel,
    dispatched_at: t.dispatchedAtLabel,
  }

  return (
    <>
      <ul className="detail-list">
        {rows.map((row) => (
          <li key={row.key}>
            <span>{labels[row.key] ?? row.key.replace(/_/g, ' ')}</span>
            <strong>
              {row.key === 'dispatched_at' ? formatDate(row.value, language) : row.value}
            </strong>
          </li>
        ))}
      </ul>

      {receipt ? (
        <div className="receipt-block">
          <a className="receipt-link" href={receipt} target="_blank" rel="noreferrer">
            <ExternalLink size={14} aria-hidden="true" /> {t.openReceipt}
          </a>
          <img
            className="receipt-thumb"
            src={receipt}
            alt={t.consignmentReceipt}
            loading="lazy"
            decoding="async"
            onError={(event) => {
              event.currentTarget.style.display = 'none'
            }}
          />
          <small>{t.receiptHint}</small>
        </div>
      ) : (
        <p className="filter-note">
          <ImageOff size={13} aria-hidden="true" /> {t.consignmentReceipt}: {t.trackingEmpty}
        </p>
      )}
    </>
  )
}
