import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import {
  clearAuthToken,
  getAuthToken,
  getCurrentCustomer,
  normalizeMyanmarPhone,
  requestPhoneOtpCode,
  saveAuthToken,
  verifyPhoneOtpCode,
  updateCurrentCustomer,
} from '../lib/maxx-api'
import { describeError } from '../lib/errors'
import { useLanguage } from './LanguageContext'
import { useCart } from './CartContext'

export type MaxxCustomer = {
  id: string
  email: string | null
  phone: string | null
  first_name: string | null
}

type Challenge = { id: string; phone: string; expiresAt: number; resendAt: number }

type AuthContextValue = {
  token: string | null
  customer: MaxxCustomer | null
  isAuthenticated: boolean
  verifiedPhone: string
  challengeActive: boolean
  challengePhone: string
  resendIn: number
  expiresIn: number
  isBusy: boolean
  error: string
  sendCode: (phone: string) => Promise<boolean>
  verifyCode: (code: string) => Promise<{ ok: boolean; cartTransferred: boolean }>
  changePhone: () => void
  updateProfile: (firstName: string) => Promise<boolean>
  signOut: () => void
  clearError: () => void
}

const AuthContext = createContext<AuthContextValue | null>(null)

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
  const [token, setToken] = useState<string | null>(() => getAuthToken())
  const [customer, setCustomer] = useState<MaxxCustomer | null>(null)
  const [verifiedPhone, setVerifiedPhone] = useState('')
  const [challenge, setChallenge] = useState<Challenge | null>(null)
  const [resendIn, setResendIn] = useState(0)
  const [expiresIn, setExpiresIn] = useState(0)
  const [isBusy, setIsBusy] = useState(false)
  const [error, setError] = useState('')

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
      .catch(() => {
        if (cancelled) return
        clearAuthToken()
        setToken(null)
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
        saveAuthToken(result.token)
        setToken(result.token)
        setVerifiedPhone(result.challenge.phone_number)
        setChallenge(null)
        if (result.cart_transferred) await refreshCart()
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

  const signOut = useCallback(() => {
    clearAuthToken()
    setToken(null)
    setCustomer(null)
    setVerifiedPhone('')
    setChallenge(null)
    setError('')
  }, [])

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
