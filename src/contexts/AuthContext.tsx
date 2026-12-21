import { useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  clearLegacyAuthToken,
  createCustomerSession,
  CUSTOMER_SESSION,
  endCustomerSession,
  getCurrentCustomer,
  markCustomerSession,
  normalizeMyanmarPhone,
  requestPhoneOtpCode,
  verifyPhoneOtpCode,
  updateCurrentCustomer,
} from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { useLanguage } from './LanguageContext'
import { useCart } from './CartContext'
import { useOrders } from './OrdersContext'
import { AuthContext, type AuthContextValue, type MaxxCustomer } from './auth-context-value'

type Challenge = { id: string; phone: string; expiresAt: number; resendAt: number }

/**
 * Phone-OTP session.
 *
 * The guest cart id is sent with verification so the backend's
 * `mergeGuestCartWorkflow` transfers the cart to the new customer. The cart is
 * never cleared here; only its owner changes.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const { language, t } = useLanguage()
  const { cartId, refresh: refreshCart } = useCart()
  const { clearOrders } = useOrders()
  const [token, setToken] = useState<string | null>(null)
  const [customer, setCustomer] = useState<MaxxCustomer | null>(null)
  const [verifiedPhone, setVerifiedPhone] = useState('')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const [expiresIn, setExpiresIn] = useState(0)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    clearLegacyAuthToken()
    let cancelled = false
    getCurrentCustomer()
      .then(({ customer: current }) => {
        if (cancelled) return
        markCustomerSession(true)
        setCustomer(current)
        setVerifiedPhone(current.phone ?? '')
        setToken(CUSTOMER_SESSION)
      })
      .catch(() => { /* A guest or an offline visitor can still use the storefront. */ })
    return () => { cancelled = true }
  }, [])

  useEffect(() => {
    if (!token) {
      setCustomer(null)
      return
    }
    let cancelled = false
    getCurrentCustomer(token)
      .then(({ customer: current }) => {
        if (cancelled) return
        setCustomer(current)
        if (current.phone) setVerifiedPhone((value) => value || current.phone || '')
      })
      .catch((cause: unknown) => {
        if (cancelled) return
        if ([401, 403].includes((cause as { status?: number }).status ?? 0)) {
          markCustomerSession(false)
          setToken(null)
          setCustomer(null)
        }
      })
    return () => {
      cancelled = true
    }
  }, [token])

  useEffect(() => {
    if (!challenge) {
      setResendIn(0)
      setExpiresIn(0)
      return
    }
    const tick = () => {
      const now = Date.now()
      setResendIn(Math.max(0, Math.ceil((challenge.resendAt - now) / 1000)))
      setExpiresIn(Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000)))
    }
    tick()
    const timer = window.setInterval(tick, 1000)
    return () => window.clearInterval(timer)
  }, [challenge])

  const sendCode = useCallback(
    async (input: string): Promise<boolean> => {
      const phone = normalizeMyanmarPhone(input)
      const digits = phone.replace(/\D/g, '')
      if (digits.length < 8 || digits.length > 15) {
        setError(t.phonePlaceholder)
        return false
      }
      setIsBusy(true)
      setError('')
      try {
        const response = await requestPhoneOtpCode(phone, 'login')
        const now = Date.now()
        setChallenge({
          id: response.challenge.id,
          phone: response.challenge.phone_number,
          expiresAt: now + Math.max(60, response.expires_in_seconds) * 1000,
          resendAt: now + Math.max(0, response.resend_after_seconds) * 1000,
        })
        return true
      } catch (caught) {
        setError(describeError(caught, language, t.genericError))
        return false
      } finally {
        setIsBusy(false)
      }
    },
    [language, t.genericError, t.phonePlaceholder],
  )

  const verifyCode = useCallback(
    async (code: string): Promise<{ ok: boolean; cartTransferred: boolean }> => {
      if (!challenge) {
        setError(t.otpCodeLabel)
        return { ok: false, cartTransferred: false }
      }
      setIsBusy(true)
      setError('')
      try {
        const result = await verifyPhoneOtpCode({
          challengeId: challenge.id,
          phone: challenge.phone,
          code,
          ...(cartId ? { cartId } : {}),
        })
        if (!result.token) throw new Error('AUTH_TOKEN_MISSING')
        await createCustomerSession(result.token)
        setToken(CUSTOMER_SESSION)
        setVerifiedPhone(result.challenge.phone_number)
        setChallenge(null)
        // A cart refresh can fail on an unstable connection after the server
        // has already established the session. Keep login successful.
        if (cartId) void refreshCart().catch(() => {})
        return { ok: true, cartTransferred: Boolean(result.cart_transferred) }
      } catch (caught) {
        setError(describeError(caught, language, t.genericError))
        return { ok: false, cartTransferred: false }
      } finally {
        setIsBusy(false)
      }
    },
    [cartId, challenge, language, refreshCart, t.genericError, t.otpCodeLabel],
  )

  const changePhone = useCallback(() => {
    setChallenge(null)
    setError('')
    setVerifiedPhone('')
  }, [])

  const updateProfile = useCallback(async (firstName: string): Promise<boolean> => {
    if (!token || !firstName.trim() || firstName.trim().length > 100) return false
    setIsBusy(true)
    setError('')
    try {
      const { customer: updated } = await updateCurrentCustomer(firstName.trim(), token)
      setCustomer(updated)
      return true
    } catch (cause) {
      setError(describeError(cause, language, t.genericError))
      return false
    } finally {
      setIsBusy(false)
    }
  }, [token, language, t.genericError])

  const signOut = useCallback(async () => {
    setIsBusy(true)
    setError('')
    try {
      await endCustomerSession()
      setToken(null)
      setCustomer(null)
      setVerifiedPhone('')
      setChallenge(null)
      clearOrders()
    } catch (cause) {
      setError(describeError(cause, language, t.genericError))
    } finally {
      setIsBusy(false)
    }
  }, [clearOrders, language, t.genericError])

  const value = useMemo<AuthContextValue>(
    () => ({
      token,
      customer,
      isAuthenticated: Boolean(token),
      verifiedPhone,
      challengeActive: Boolean(challenge),
      challengePhone: challenge?.phone ?? '',
      resendIn,
      expiresIn,
      isBusy,
      error,
      sendCode,
      verifyCode,
      changePhone,
      updateProfile,
      signOut,
      clearError: () => setError(''),
    }),
    [
      challenge,
      changePhone,
      updateProfile,
      customer,
      error,
      expiresIn,
      isBusy,
      resendIn,
      sendCode,
      signOut,
      token,
      verifiedPhone,
      verifyCode,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) throw new Error('useAuth must be used inside AuthProvider')
  return context
}
