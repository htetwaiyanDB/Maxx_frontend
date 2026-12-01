import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import { translations, type Dictionary, type Language } from '../i18n'
import { formatMmk } from '../lib/format'
import { STORAGE_KEYS, readText, writeText } from '../lib/storage'

type LanguageContextValue = {
  language: Language
  setLanguage: (language: Language) => void
  toggleLanguage: () => void
  t: Dictionary
  formatPrice: (amount: number | null | undefined) => string
}

const LanguageContext = createContext<LanguageContextValue | null>(null)

const TITLES: Record<Language, string> = {
  my: 'MAXX Moto — ဆိုင်ကယ်အသုံးအဆောင်များ',
  en: 'MAXX Moto — Motorcycle parts & accessories',
}

/** Burmese is the default; the choice is persisted so a refresh keeps it. */
export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguage] = useState<Language>(() =>
    readText(STORAGE_KEYS.language) === 'en' ? 'en' : 'my',
  )

  useEffect(() => {
    document.documentElement.lang = language
    document.title = TITLES[language]
    writeText(STORAGE_KEYS.language, language)
  }, [language])

  const value = useMemo<LanguageContextValue>(
    () => ({
      language,
      setLanguage,
      toggleLanguage: () => setLanguage((current) => (current === 'my' ? 'en' : 'my')),
      t: translations[language],
      formatPrice: (amount) => formatMmk(amount, language),
    }),
    [language],
  )

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>
}

export function useLanguage(): LanguageContextValue {
  const context = useContext(LanguageContext)
  if (!context) throw new Error('useLanguage must be used inside LanguageProvider')
  return context
}
