/**
 * Region/State reference data.
 *
 * The backend accepts `region` as free text (max 120 chars) and has no location
 * API yet (see API_INTEGRATION_GAP_REPORT.md GAP-7), so this list is the
 * client-supplied reference set: Myanmar's 7 states, 7 regions and the union
 * territory. `value` is the English name because that is what staff-facing
 * order records already use. Township stays free text — no township dataset is
 * invented.
 */
export type MyanmarRegion = {
  code: string
  value: string
  my: string
  en: string
}

export const MYANMAR_REGIONS: MyanmarRegion[] = [
  { code: 'MM-01', value: 'Kachin', my: 'ကချင်ပြည်နယ်', en: 'Kachin' },
  { code: 'MM-02', value: 'Kayah', my: 'ကယားပြည်နယ်', en: 'Kayah' },
  { code: 'MM-03', value: 'Kayin', my: 'ကရင်ပြည်နယ်', en: 'Kayin' },
  { code: 'MM-04', value: 'Chin', my: 'ချင်းပြည်နယ်', en: 'Chin' },
  { code: 'MM-05', value: 'Mon', my: 'မွန်ပြည်နယ်', en: 'Mon' },
  { code: 'MM-06', value: 'Rakhine', my: 'ရခိုင်ပြည်နယ်', en: 'Rakhine' },
  { code: 'MM-07', value: 'Shan', my: 'ရှမ်းပြည်နယ်', en: 'Shan' },
  { code: 'MM-11', value: 'Sagaing', my: 'စစ်ကိုင်းတိုင်းဒေသကြီး', en: 'Sagaing' },
  { code: 'MM-12', value: 'Tanintharyi', my: 'တနင်္သာရီတိုင်းဒေသကြီး', en: 'Tanintharyi' },
  { code: 'MM-13', value: 'Bago', my: 'ပဲခူးတိုင်းဒေသကြီး', en: 'Bago' },
  { code: 'MM-14', value: 'Magway', my: 'မကွေးတိုင်းဒေသကြီး', en: 'Magway' },
  { code: 'MM-15', value: 'Mandalay', my: 'မန္တလေးတိုင်းဒေသကြီး', en: 'Mandalay' },
  { code: 'MM-16', value: 'Yangon', my: 'ရန်ကုန်တိုင်းဒေသကြီး', en: 'Yangon' },
  { code: 'MM-17', value: 'Ayeyarwady', my: 'ဧရာဝတီတိုင်းဒေသကြီး', en: 'Ayeyarwady' },
  { code: 'MM-18', value: 'Nay Pyi Taw', my: 'နေပြည်တော်', en: 'Nay Pyi Taw' },
]

export function regionName(region: string, language: 'my' | 'en'): string {
  const match = MYANMAR_REGIONS.find((item) => item.value === region)
  return match ? match[language] : region
}
