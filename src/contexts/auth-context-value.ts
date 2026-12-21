import { createContext } from 'react'

export type MaxxCustomer = {
  id: string
  email: string | null
  phone: string | null
  first_name: string | null
}

export type AuthContextValue = {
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

export const AuthContext = createContext<AuthContextValue | null>(null)
