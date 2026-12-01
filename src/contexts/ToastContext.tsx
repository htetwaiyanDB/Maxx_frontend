import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AlertCircle, Check, X } from 'lucide-react'
import { useLanguage } from './LanguageContext'

type ToastTone = 'success' | 'error'

type Toast = { id: number; message: string; tone: ToastTone }

type ToastContextValue = {
  notify: (message: string, tone?: ToastTone) => void
}

const ToastContext = createContext<ToastContextValue | null>(null)

/** Single-slot toast that reuses the existing `.toast` styling. */
export function ToastProvider({ children }: { children: ReactNode }) {
  const { t } = useLanguage()
  const [toast, setToast] = useState<Toast | null>(null)
  const timer = useRef<number | undefined>(undefined)

  const notify = useCallback((message: string, tone: ToastTone = 'success') => {
    if (!message) return
    setToast({ id: Date.now(), message, tone })
  }, [])

  useEffect(() => {
    if (!toast) return
    window.clearTimeout(timer.current)
    timer.current = window.setTimeout(() => setToast(null), 3400)
    return () => window.clearTimeout(timer.current)
  }, [toast])

  const value = useMemo(() => ({ notify }), [notify])

  return (
    <ToastContext.Provider value={value}>
      {children}
      {toast && (
        <div className="toast" role="status" aria-live="polite">
          <span className={toast.tone === 'error' ? 'toast-icon is-error' : 'toast-icon'}>
            {toast.tone === 'error' ? <AlertCircle size={16} /> : <Check size={16} />}
          </span>
          {toast.message}
          <button onClick={() => setToast(null)} aria-label={t.dismiss} type="button">
            <X size={15} />
          </button>
        </div>
      )}
    </ToastContext.Provider>
  )
}

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) throw new Error('useToast must be used inside ToastProvider')
  return context
}
