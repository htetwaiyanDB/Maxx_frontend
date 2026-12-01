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
  return new Intl.DateTimeFormat(language === 'my' ? 'my-MM' : 'en-GB', {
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
