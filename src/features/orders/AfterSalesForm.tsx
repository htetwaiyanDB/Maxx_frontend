import { useEffect, useState, type FormEvent } from 'react'
import { Send } from 'lucide-react'
import { getAfterSalesCases, submitAfterSalesCase, type AfterSalesCaseInput, type MaxxAfterSalesCase } from '../../lib/maxx-api'
import { describeError } from '../../lib/errors'
import { useAuth } from '../../contexts/AuthContext'
import { useLanguage } from '../../contexts/LanguageContext'

const CASE_TYPES: AfterSalesCaseInput['caseType'][] = [
  'damaged_item',
  'wrong_item',
  'missing_item',
  'undelivered',
  'return_request',
]

/**
 * `POST /store/orders/:id/after-sales` needs the internal order id + customer
 * token, so the form only asks for those two fields.
 */
export function AfterSalesForm({ order }: { order: { id: string; display_id: string } }) {
  const { t, language } = useLanguage()
  const { token } = useAuth()
  const [caseType, setCaseType] = useState<AfterSalesCaseInput['caseType']>('damaged_item')
  const [notes, setNotes] = useState('')
  const [itemRef, setItemRef] = useState('')
  const [photos, setPhotos] = useState('')
  const [isBusy, setIsBusy] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')
  const [cases, setCases] = useState<MaxxAfterSalesCase[]>([])
  const [casesLoading, setCasesLoading] = useState(false)
  const [casesError, setCasesError] = useState(false)
  const [casesAttempt, setCasesAttempt] = useState(0)
  useEffect(() => {
    if (!token) return
    let active = true
    setCasesLoading(true)
    setCasesError(false)
    void getAfterSalesCases(order.id, token).then((result) => {
      if (active) { setCases(result.cases); setCasesLoading(false) }
    }).catch(() => { if (active) { setCasesError(true); setCasesLoading(false) } })
    return () => { active = false }
  }, [order.id, token, casesAttempt])

  const labels: Record<AfterSalesCaseInput['caseType'], string> = {
    damaged_item: t.damagedItem,
    wrong_item: t.wrongItem,
    missing_item: t.missingItem,
    undelivered: t.undelivered,
    return_request: t.returnRequest,
  }

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setMessage('')
    setError('')
    if (!token) {
      setError(t.needPhoneVerification)
      return
    }
    setIsBusy(true)
    try {
      await submitAfterSalesCase(
        order.id,
        {
          caseType,
          notes: notes.trim() || undefined,
          itemReferences: itemRef.trim() || undefined,
          photoUrls: photos
            .split(',')
            .map((url) => url.trim())
            .filter(Boolean),
        },
        token,
      )
      setMessage(t.afterSalesSuccess)
      const refreshed = await getAfterSalesCases(order.id, token).catch(() => null)
      if (refreshed) setCases(refreshed.cases)
      setNotes('')
      setItemRef('')
      setPhotos('')
    } catch (caught) {
      setError(describeError(caught, language, t.afterSalesError))
    } finally {
      setIsBusy(false)
    }
  }

  return (
    <form className="after-sales-form" onSubmit={submit}>
      <h3>{t.afterSalesTitle}</h3>
      <p className="checkout-intro">{t.afterSalesIntro}</p>
      {casesLoading && <p className="checkout-hint" role="status">{t.waiting}</p>}
      {casesError && <p className="checkout-error" role="alert">{t.afterSalesError} <button type="button" onClick={() => setCasesAttempt((value) => value + 1)}>{t.retry}</button></p>}
      {cases.length > 0 && <div className="detail-list" aria-live="polite">
        {cases.map((item) => <p key={item.id}>
          <strong>{labels[item.case_type as AfterSalesCaseInput['caseType']] ?? item.case_type}</strong>
          {' Â· '}{item.status}{item.resolution?.note ? ` Â· ${item.resolution.note}` : ''}
        </p>)}
      </div>}

      <label htmlFor="after-sales-type">{t.afterSalesType}</label>
      <select
        id="after-sales-type"
        value={caseType}
        onChange={(event) => setCaseType(event.target.value as AfterSalesCaseInput['caseType'])}
      >
        {CASE_TYPES.map((value) => (
          <option key={value} value={value}>
            {labels[value]}
          </option>
        ))}
      </select>

      <label htmlFor="after-sales-item">{t.afterSalesItemRef}</label>
      <input id="after-sales-item" value={itemRef} onChange={(event) => setItemRef(event.target.value)} maxLength={200} />

      <label htmlFor="after-sales-notes">{t.afterSalesNotes}</label>
      <textarea
        id="after-sales-notes"
        rows={3}
        placeholder={t.afterSalesNotesPlaceholder}
        value={notes}
        onChange={(event) => setNotes(event.target.value)}
        maxLength={1000}
      />

      <label htmlFor="after-sales-photos">{t.afterSalesPhotos}</label>
      <input
        id="after-sales-photos"
        value={photos}
        onChange={(event) => setPhotos(event.target.value)}
        placeholder="https://…"
      />
      <p className="checkout-hint">{t.afterSalesPhotoHint}</p>

      {message && (
        <p className="checkout-hint" role="status">
          {message}
        </p>
      )}
      {error && (
        <p className="checkout-error" role="alert">
          {error}
        </p>
      )}

      <button className="checkout-button" type="submit" disabled={isBusy}>
        <Send size={15} aria-hidden="true" /> {isBusy ? t.waiting : t.afterSalesSubmit}
      </button>
      <p className="checkout-hint">{t.afterSalesPolicy}</p>
    </form>
  )
}
