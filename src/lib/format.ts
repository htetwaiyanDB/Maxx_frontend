/** Price/date formatting shared by every page. */

export function formatMmk(amount: number | null | undefined, language: 'my' | 'en' = 'my'): string {
  const value = Number(amount ?? 0)
  const safe = Number.isFinite(value) ? value : 0
  const digits = safe.toLocaleString('en-US', { maximumFractionDigits: 0 })
  return language === 'my' ? `${digits} ကျပ်` : `${digits} Ks`
}

export function formatDate(value: string | null | undefined, language: 'my' | 'en' = 'my'): string {
  if (!value) return '—'
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return '—'
  if (language === 'my') {
    // Explicit month names avoid browsers falling back to English for my-MM.
    const months = [
      'ဇန်နဝါရီ', 'ဖေဖော်ဝါရီ', 'မတ်', 'ဧပြီ', 'မေ', 'ဇွန်',
      'ဇူလိုင်', 'ဩဂုတ်', 'စက်တင်ဘာ', 'အောက်တိုဘာ', 'နိုဝင်ဘာ', 'ဒီဇင်ဘာ',
    ]
    const digits = (number: number, length = 1) => String(number).padStart(length, '0')
    return `${digits(date.getDate())} ${months[date.getMonth()]} ${date.getFullYear()}၊ ${digits(date.getHours(), 2)}:${digits(date.getMinutes(), 2)}`
  }
  return new Intl.DateTimeFormat('en-GB', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date)
}

export const clampQuantity = (value: number, max = 99): number => {
  const rounded = Math.floor(Number.isFinite(value) ? value : 1)
  return Math.min(Math.max(rounded, 1), max)
}
