import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { ArrowRight, Check, CreditCard, MapPin, Shield, Truck } from 'lucide-react'
import { createMaxxOrder, getTransportGates, type MaxxTransportGate } from '../../lib/maxx-api'
import { errorCode, describeError } from '../../lib/errors'
import { fillTemplate } from '../../i18n'
import { regionName, MYANMAR_REGIONS } from '../../data/myanmar'
import { STORAGE_KEYS, readJson, writeJson } from '../../lib/storage'
import { checkoutAttemptKey, checkoutFingerprint, clearCheckoutAttempt } from '../../lib/checkout-attempt'
import type { DeliveryChoice, MaxxPublicOrder } from '../../types/maxx'
import { useAuth } from '../../contexts/AuthContext'
import { useCart } from '../../contexts/CartContext'
import { useLanguage } from '../../contexts/LanguageContext'
import { useOrders } from '../../contexts/OrdersContext'
import { useToast } from '../../contexts/ToastContext'

type Step = 'otp' | 'details' | 'review'

type Profile = {
  name: string
  region: string
  township: string
  choice: DeliveryChoice
  transportGateId: string
  note: string
}

const EMPTY_PROFILE: Profile = { name: '', region: '', township: '', choice: 'direct_delivery', transportGateId: '', note: '' }

const formatCountdown = (seconds: number) => {
  const safe = Math.max(0, seconds)
  const minutes = Math.floor(safe / 60)
  return `${minutes}:${String(safe % 60).padStart(2, '0')}`
}

/** Checkout: phone OTP → minimal delivery details → review → MaxX order. */
export function CheckoutFlow({ onCompleted }: { onCompleted: (order: MaxxPublicOrder) => void }) {
  const { t, language, formatPrice } = useLanguage()
  const auth = useAuth()
  const cart = useCart()
  const orders = useOrders()
  const { notify } = useToast()

  const [step, setStep] = useState<Step>(() => (auth.isAuthenticated ? 'details' : 'otp'))
  const [profile, setProfile] = useState<Profile>(() => ({
    ...EMPTY_PROFILE,
    ...readJson<Partial<Profile>>(STORAGE_KEYS.checkoutProfile, {}),
  }))
  const [phoneInput, setPhoneInput] = useState('')
  const [code, setCode] = useState('')
  const [formError, setFormError] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [transportGates, setTransportGates] = useState<MaxxTransportGate[]>([])
  const [gatesLoading, setGatesLoading] = useState(false)
  const [gatesError, setGatesError] = useState(false)
  const [gatesAttempt, setGatesAttempt] = useState(0)

  useEffect(() => {
    if (!profile.region || profile.choice !== 'bus_gate') { setTransportGates([]); setGatesError(false); setGatesLoading(false); return }
    let active = true
    setTransportGates([])
    setGatesLoading(true)
    setGatesError(false)
    void getTransportGates(profile.region).then(({ gates }) => {
      if (active) { setTransportGates(gates); setGatesLoading(false) }
    }).catch(() => { if (active) { setTransportGates([]); setGatesError(true); setGatesLoading(false) } })
    return () => { active = false }
  }, [profile.region, profile.choice, gatesAttempt])

  useEffect(() => {
    writeJson(STORAGE_KEYS.checkoutProfile, { ...profile, note: '' })
  }, [profile])

  const update = (patch: Partial<Profile>) => setProfile((current) => ({ ...current, ...patch, ...(patch.region !== undefined && patch.region !== current.region ? { transportGateId: '' } : {}) }))

  const deliveryLabel = useMemo(() => {
    if (profile.choice === 'bus_gate') return t.deliveryBusGate
    if (profile.choice === 'direct_delivery') return t.deliveryDirect
    return t.deliveryConsult
  }, [profile.choice, t.deliveryBusGate, t.deliveryConsult, t.deliveryDirect])

  const stepItems = [
    { id: 'otp' as Step, label: t.stepOtp },
    { id: 'details' as Step, label: t.stepDetails },
    { id: 'review' as Step, label: t.stepReview },
  ]
  const stepIndex = Math.max(0, stepItems.findIndex((item) => item.id === step))

  const submitOtp = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    if (!auth.challengeActive) {
      await auth.sendCode(phoneInput)
      return
    }
    const result = await auth.verifyCode(code)
    if (result.ok) {
      setCode('')
      setStep('details')
    }
  }

  const submitDetails = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault()
    setFormError('')
    if (!auth.verifiedPhone) {
      setStep('otp')
      setFormError(t.verifiedPhoneNote)
      return
    }
    if (!profile.name.trim() || !profile.region.trim() || !profile.township.trim()) {
      setFormError(t.requiredField)
      return
    }
    setStep('review')
  }

  const placeOrder = async () => {
    if (cart.voucherStatus === 'checking' || cart.voucherStatus === 'invalid' || cart.voucherStatus === 'preview') {
      setFormError(cart.voucherError || (cart.voucherStatus === 'preview' ? t.voucherAuthRequired : t.voucherChecking))
      return
    }
    if (!auth.token || !auth.verifiedPhone) {
      setStep('otp')
      return
    }
    if (!cart.cartId) {
      setFormError(t.cartStockError)
      return
    }
    setIsSubmitting(true)
    setFormError('')
    try {
      const check = await cart.revalidate()
      if (!check.ok) {
        setFormError(check.message)
        return
      }
      const consultNote = profile.choice === 'consult' ? 'ပို့ဆောင်မှုနည်းလမ်းကို Viber မှ ဆိုင်နှင့် တိုင်ပင်ရန်' : ''
      const note = [profile.note.trim(), consultNote].filter(Boolean).join(' | ')
      const { order } = await createMaxxOrder(
        {
          cartId: cart.cartId,
          idempotencyKey: checkoutAttemptKey(checkoutFingerprint(cart.cartId, cart.lines, cart.voucherCode)),
          customerName: profile.name.trim(),
          phoneNumber: auth.verifiedPhone,
          region: profile.region.trim(),
          township: profile.township.trim(),
          deliveryPreference: profile.choice,
          transportGateId: profile.choice === 'bus_gate' ? profile.transportGateId || undefined : undefined,
          voucherCode: cart.voucherCode || undefined,
          note: note || undefined,
        },
        auth.token,
      )
      orders.saveOrder(order)
      clearCheckoutAttempt()
      notify(t.doneThanks)
      onCompleted(order)
    } catch (caught) {
      const failure = errorCode(caught)
      if (failure === 'CUSTOMER_AUTH_REQUIRED' || failure === 'PHONE_VERIFICATION_REQUIRED') {
        setStep('otp')
      }
      setFormError(describeError(caught, language, t.orderError))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="checkout-flow">
      <ol className="checkout-steps" aria-label={t.checkoutTitle}>
        {stepItems.map((item, index) => (
          <li
            key={item.id}
            className={index < stepIndex ? 'is-done' : index === stepIndex ? 'is-active' : 'is-todo'}
            aria-current={index === stepIndex ? 'step' : undefined}
          >
            <span className="checkout-step-index" aria-hidden="true">
              {index < stepIndex ? <Check size={12} /> : index + 1}
            </span>
            <span className="checkout-step-label">{item.label}</span>
          </li>
        ))}
      </ol>

      {step === 'otp' && (
        <form className="checkout-form" onSubmit={submitOtp}>
          <p className="checkout-intro">{t.otpIntro}</p>
          {!auth.challengeActive ? (
            <>
              <div className="checkout-field">
                <label htmlFor="checkout-phone">{t.phoneLabel}</label>
                <input
                  id="checkout-phone"
                  type="tel"
                  inputMode="tel"
                  autoComplete="tel"
                  placeholder={t.phonePlaceholder}
                  value={phoneInput}
                  onChange={(event) => setPhoneInput(event.target.value)}
                  required
                />
              </div>
              <p className="checkout-hint is-plain">
                <Shield size={15} aria-hidden="true" /> {t.otpPrivacy}
              </p>
              {auth.error && (
                <p className="checkout-error" role="alert">
                  {auth.error}
                </p>
              )}
              <div className="checkout-actions">
                <button className="checkout-button" type="submit" disabled={auth.isBusy}>
                  {auth.isBusy ? t.waiting : t.sendCode} <ArrowRight size={16} aria-hidden="true" />
                </button>
                <p className="checkout-demo-note">{t.otpNote}</p>
              </div>
            </>
          ) : (
            <>
              <div className="checkout-field">
                <label htmlFor="checkout-code">{t.otpCodeLabel}</label>
                <input
                  id="checkout-code"
                  className="otp-input"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  pattern="[0-9]*"
                  maxLength={10}
                  placeholder="123456"
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  required
                />
              </div>
              <p className="checkout-hint is-plain">
                <Shield size={15} aria-hidden="true" /> {t.otpSentTo} {auth.challengePhone}
              </p>
              <p className="checkout-hint is-plain">
                {fillTemplate(t.otpExpiresIn, { time: formatCountdown(auth.expiresIn) })}
              </p>
              {auth.error && (
                <p className="checkout-error" role="alert">
                  {auth.error}
                </p>
              )}
              <div className="checkout-actions">
                <button className="checkout-button" type="submit" disabled={auth.isBusy}>
                  {auth.isBusy ? t.waiting : t.verifyCode} <ArrowRight size={16} aria-hidden="true" />
                </button>
                <div className="checkout-actions-row">
                  <button
                    className="ghost-button"
                    type="button"
                    disabled={auth.resendIn > 0 || auth.isBusy}
                    onClick={() => void auth.sendCode(auth.challengePhone)}
                  >
                    {auth.resendIn > 0 ? `${t.resendIn} ${auth.resendIn}s` : t.resendCode}
                  </button>
                  <button
                    className="ghost-button"
                    type="button"
                    onClick={() => {
                      auth.changePhone()
                      setCode('')
                    }}
                  >
                    {t.changePhone}
                  </button>
                </div>
              </div>
            </>
          )}
        </form>
      )}

      {step === 'details' && (
        <form className="checkout-form" onSubmit={submitDetails}>
          <p className="checkout-intro">{t.detailsIntro}</p>

          <section className="checkout-section">
            <h3 className="checkout-section-title">{t.reviewCustomer}</h3>
            <div className="checkout-field">
              <label htmlFor="checkout-name">{t.nameLabel}</label>
              <input
                id="checkout-name"
                autoComplete="name"
                placeholder={t.namePlaceholder}
                value={profile.name}
                onChange={(event) => update({ name: event.target.value })}
                maxLength={200}
                required
              />
            </div>

            <div className="checkout-field">
              <label htmlFor="checkout-verified-phone">{t.verifiedPhone}</label>
              <div className="checkout-field-inline">
                <input id="checkout-verified-phone" value={auth.verifiedPhone || '—'} readOnly aria-readonly="true" />
                <button className="checkout-field-action" type="button" onClick={() => setStep('otp')}>
                  {t.editLabel}
                </button>
              </div>
              <p className="checkout-hint is-plain">{t.verifiedPhoneNote}</p>
            </div>
          </section>

          <section className="checkout-section">
            <h3 className="checkout-section-title">{t.detailsTitle}</h3>
            <div className="checkout-field-row">
              <div className="checkout-field">
                <label htmlFor="checkout-region">{t.regionLabel}</label>
                <select
                  id="checkout-region"
                  value={profile.region}
                  onChange={(event) => update({ region: event.target.value })}
                  required
                >
                  <option value="">{t.regionPlaceholder}</option>
                  {MYANMAR_REGIONS.map((region) => (
                    <option key={region.code} value={region.value}>
                      {region[language]}
                    </option>
                  ))}
                </select>
              </div>

              <div className="checkout-field">
                <label htmlFor="checkout-township">{t.townshipLabel}</label>
                <input
                  id="checkout-township"
                  autoComplete="address-level3"
                  placeholder={t.townshipPlaceholder}
                  value={profile.township}
                  onChange={(event) => update({ township: event.target.value })}
                  maxLength={120}
                  required
                />
                <p className="checkout-hint is-plain">{t.townshipHint}</p>
              </div>
            </div>

            <fieldset className="checkout-options">
              <legend>{t.deliveryTitle}</legend>
              {[
                { id: 'direct_delivery' as const, label: t.deliveryDirect, text: t.deliveryDirectText, Icon: Truck },
                { id: 'bus_gate' as const, label: t.deliveryBusGate, text: t.deliveryBusGateText, Icon: MapPin },
                { id: 'consult' as const, label: t.deliveryConsult, text: t.deliveryConsultText, Icon: CreditCard },
              ].map((option) => (
                <label key={option.id} className={profile.choice === option.id ? 'is-selected' : ''}>
                  <input
                    type="radio"
                    name="delivery-choice"
                    value={option.id}
                    checked={profile.choice === option.id}
                    onChange={() => update({ choice: option.id })}
                  />
                  <span className="checkout-option-body">
                    <span className="checkout-option-name">
                      <option.Icon size={15} aria-hidden="true" /> {option.label}
                    </span>
                    <small className="checkout-option-note">{option.text}</small>
                  </span>
                </label>
              ))}
            </fieldset>
            {profile.choice === 'bus_gate' && gatesLoading && <p className="checkout-hint" role="status">{t.waiting}</p>}
            {profile.choice === 'bus_gate' && gatesError && <p className="checkout-error" role="alert">{language === 'my' ? 'ကားဂိတ်စာရင်းကို ယူ၍မရပါ။' : 'Could not load bus gates.'} <button type="button" onClick={() => setGatesAttempt((value) => value + 1)}>{t.retry}</button></p>}
            {profile.choice === 'bus_gate' && transportGates.length > 0 && <div className="checkout-field">
              <label htmlFor="checkout-transport-gate">{language === 'my' ? 'á€€á€¬á€¸á€‚á€­á€á€º / á€•á€­á€¯á€·á€†á€±á€¬á€„á€ºá€›á€±á€¸á€€á€¯á€™á€¹á€•á€á€®' : 'Bus gate / transport company'}</label>
              <select id="checkout-transport-gate" value={profile.transportGateId}
                onChange={(event) => update({ transportGateId: event.target.value })}>
                <option value="">{language === 'my' ? 'á€”á€±á€¬á€€á€ºá€™á€¾ á€†á€­á€¯á€„á€ºá€”á€¾á€„á€·á€º á€¡á€á€Šá€ºá€•á€¼á€¯á€™á€Šá€º' : 'Confirm with shop later'}</option>
                {transportGates.map((gate) => <option key={gate.id} value={gate.id}>{gate.company_name} Â· {gate.gate_name}</option>)}
              </select>
            </div>}
            <p className="checkout-hint is-plain">{t.deliveryDetailsNote}</p>
          </section>

          <section className="checkout-section">
            <div className="checkout-field">
              <label htmlFor="checkout-note">{t.noteLabel}</label>
              <textarea
                id="checkout-note"
                rows={2}
                maxLength={500}
                placeholder={t.notePlaceholder}
                value={profile.note}
                onChange={(event) => update({ note: event.target.value })}
              />
            </div>
          </section>

          {formError && (
            <p className="checkout-error" role="alert">
              {formError}
            </p>
          )}
          <div className="checkout-actions">
            <button className="checkout-button" type="submit">
              {t.continueToReview} <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </form>
      )}

      {step === 'review' && (
        <div className="checkout-form">
          <p className="checkout-intro">{t.reviewIntro}</p>

          <div className="review-card">
            <h4>{t.reviewCustomer}</h4>
            <p>{profile.name}</p>
            <p>{auth.verifiedPhone}</p>
          </div>

          <div className="review-card">
            <h4>{t.reviewDelivery}</h4>
            <p>
              {regionName(profile.region, language)} · {profile.township}
            </p>
            <p>{deliveryLabel}</p>
            {profile.note.trim() && <p>{profile.note.trim()}</p>}
          </div>

          <div className="review-card">
            <h4>{t.reviewItems}</h4>
            <ul className="review-lines">
              {cart.lines.map((line) => (
                <li key={line.id}>
                  <span>
                    {line.productTitle} × {line.quantity}
                  </span>
                  <strong>{formatPrice(line.lineTotal)}</strong>
                </li>
              ))}
            </ul>
          </div>

          <div className="checkout-totals">
            <div>
              <span>{t.subtotal}</span>
              <strong>{formatPrice(cart.subtotal)}</strong>
            </div>
            {(cart.discountTotal > 0 || cart.voucherStatus === 'valid' || cart.voucherStatus === 'preview') && (
              <div>
                <span>{t.discount}</span>
                <strong>-{formatPrice(cart.discountTotal)}</strong>
              </div>
            )}
            <div>
              <span>{t.deliveryFee}</span>
              <strong>{t.deliveryToConfirm}</strong>
            </div>
            <div className="checkout-totals-grand">
              <span>{t.payableTotal}</span>
              <strong>{formatPrice(cart.total)}</strong>
            </div>
          </div>

          {cart.voucherCode ? (
            <p className="checkout-hint">{cart.voucherStatus === 'checking'
              ? t.voucherChecking
              : cart.voucherStatus === 'preview' ? t.voucherAuthRequired
                : fillTemplate(t.voucherPending, { code: cart.voucherCode })}</p>
          ) : (
            <p className="checkout-hint">{t.voucherHint}</p>
          )}
          {cart.voucherError && <p className="checkout-error" role="alert">{cart.voucherError}</p>}
          <p className="checkout-hint">{t.reviewStatement}</p>

          {formError && (
            <p className="checkout-error" role="alert">
              {formError}
            </p>
          )}

          <div className="checkout-actions">
            <button className="checkout-button" type="button" onClick={() => void placeOrder()} disabled={isSubmitting || cart.voucherStatus === 'checking' || cart.voucherStatus === 'invalid' || cart.voucherStatus === 'preview'}>
              {isSubmitting ? t.placingOrder : t.placeOrder} <ArrowRight size={16} aria-hidden="true" />
            </button>
            <div className="checkout-actions-row">
              <button className="ghost-button" type="button" disabled={isSubmitting} onClick={() => setStep('details')}>
                {t.back}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
