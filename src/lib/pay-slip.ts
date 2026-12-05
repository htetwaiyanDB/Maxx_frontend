/**
 * Pay slip image export ("ငွေချေစာမှတ်တမ်း").
 *
 * The shop sells through Viber, so the customer needs one file that survives a
 * chat thread: a high-resolution PNG that is saved to the gallery and forwarded
 * to the shop. Everything is drawn on a canvas — no PDF library, no server
 * round-trip — and the caller passes already formatted strings, so this module
 * never touches i18n or price rules.
 *
 * Nothing here runs during render: every DOM call happens inside
 * `downloadPaySlipImage()`, which is why the SSR smoke test stays green.
 */

export type PaySlipTone = 'ok' | 'wait' | 'bad'

export type PaySlipMeta = { label: string; value: string }

export type PaySlipLine = { title: string; meta: string; amount: string }

export type PaySlipTotal = { label: string; value: string; emphasis?: boolean }

export type PaySlipStatus = { label: string; value: string; tone: PaySlipTone }

export type PaySlipData = {
  brand: string
  brandSub: string
  title: string
  fileName: string
  meta: PaySlipMeta[]
  itemsTitle: string
  itemsCountLabel: string
  lines: PaySlipLine[]
  totals: PaySlipTotal[]
  statusTitle: string
  statuses: PaySlipStatus[]
  note: string
  footer: string
}

const SCALE = 2
const WIDTH = 440
const PAD = 24
const CONTENT = WIDTH - PAD * 2

const FONT = '"Noto Sans Myanmar","DM Sans",system-ui,-apple-system,"Segoe UI",sans-serif'

const INK = '#111827'
const MUTED = '#6b7280'
const SOFT = '#98a0ac'
const LINE = '#dfe3e8'
const BRAND = '#e50914'
const SURFACE = '#f6f7f9'

const TONE_STYLES: Record<PaySlipTone, { background: string; color: string }> = {
  ok: { background: '#eaf8f0', color: '#1c8b5b' },
  wait: { background: '#fff6e5', color: '#8a5b00' },
  bad: { background: '#ffecec', color: '#b7060f' },
}

const setFont = (ctx: CanvasRenderingContext2D, weight: number, size: number) => {
  ctx.font = `${weight} ${size}px ${FONT}`
}

/** Wraps by word, then by character for Burmese runs that carry no spaces. */
function wrapText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  const words = String(text ?? '').split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let current = ''

  const flush = () => {
    if (current) {
      lines.push(current)
      current = ''
    }
  }

  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate
      continue
    }
    flush()
    if (ctx.measureText(word).width <= maxWidth) {
      current = word
      continue
    }
    let chunk = ''
    for (const char of Array.from(word)) {
      if (ctx.measureText(chunk + char).width <= maxWidth) {
        chunk += char
      } else {
        if (chunk) lines.push(chunk)
        chunk = char
      }
    }
    current = chunk
  }

  flush()
  return lines.length ? lines : ['']
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  const r = Math.min(radius, height / 2, width / 2)
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.lineTo(x + width - r, y)
  ctx.arcTo(x + width, y, x + width, y + r, r)
  ctx.lineTo(x + width, y + height - r)
  ctx.arcTo(x + width, y + height, x + width - r, y + height, r)
  ctx.lineTo(x + r, y + height)
  ctx.arcTo(x, y + height, x, y + height - r, r)
  ctx.lineTo(x, y + r)
  ctx.arcTo(x, y, x + r, y, r)
  ctx.closePath()
}

function dashedRule(ctx: CanvasRenderingContext2D, y: number) {
  ctx.save()
  ctx.strokeStyle = LINE
  ctx.lineWidth = 1
  ctx.setLineDash([4, 4])
  ctx.beginPath()
  ctx.moveTo(PAD, y + 0.5)
  ctx.lineTo(WIDTH - PAD, y + 0.5)
  ctx.stroke()
  ctx.restore()
}

/** The canvas has no `auto` height, so the slip is drawn tall and cropped after. */
function renderSlip(data: PaySlipData, logo: HTMLImageElement): HTMLCanvasElement {
  const canvas = document.createElement('canvas')
  canvas.width = WIDTH * SCALE
  canvas.height = 2000 * SCALE
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('pay-slip-canvas-unavailable')

  ctx.scale(SCALE, SCALE)
  ctx.textBaseline = 'top'
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, WIDTH, canvas.height / SCALE)

  ctx.fillStyle = BRAND
  ctx.fillRect(0, 0, WIDTH, 6)
  let y = 26
  ctx.drawImage(logo, PAD, 25, 110, 30)

  setFont(ctx, 800, 18)
  ctx.fillStyle = INK
  ctx.fillText(data.brand, PAD + 122, y)

  setFont(ctx, 700, 7.5)
  ctx.fillStyle = SOFT
  ctx.fillText(data.brandSub.toUpperCase(), PAD + 122, y + 25)

  setFont(ctx, 700, 10)
  const tagWidth = ctx.measureText(data.title).width + 20
  const tagX = WIDTH - PAD - tagWidth
  ctx.fillStyle = '#fff0f0'
  roundedRect(ctx, tagX, y + 4, tagWidth, 22, 11)
  ctx.fill()
  ctx.fillStyle = BRAND
  ctx.fillText(data.title, tagX + 10, y + 10)

  y = 82
  dashedRule(ctx, y)
  y += 16

  for (const row of data.meta) {
    setFont(ctx, 500, 10.5)
    ctx.fillStyle = MUTED
    ctx.fillText(row.label, PAD, y)
    setFont(ctx, 600, 11.5)
    ctx.fillStyle = INK
    const lines = wrapText(ctx, row.value, CONTENT - 150)
    lines.forEach((line, index) => {
      ctx.fillText(line, WIDTH - PAD - ctx.measureText(line).width, y + index * 16)
    })
    y += Math.max(18, lines.length * 16 + 4)
  }

  y += 4
  dashedRule(ctx, y)
  y += 16

  setFont(ctx, 700, 9.5)
  ctx.fillStyle = SOFT
  ctx.fillText(data.itemsTitle.toUpperCase(), PAD, y)
  ctx.fillText(data.itemsCountLabel, WIDTH - PAD - ctx.measureText(data.itemsCountLabel).width, y)
  y += 20

  for (const line of data.lines) {
    const amountWidth = 130
    setFont(ctx, 600, 12)
    ctx.fillStyle = INK
    const titleLines = wrapText(ctx, line.title, CONTENT - amountWidth)
    titleLines.forEach((text, index) => {
      ctx.fillText(text, PAD, y + index * 17)
    })
    setFont(ctx, 700, 12)
    ctx.fillText(line.amount, WIDTH - PAD - ctx.measureText(line.amount).width, y)
    let nextY = y + titleLines.length * 17
    if (line.meta) {
      setFont(ctx, 500, 9.5)
      ctx.fillStyle = SOFT
      const metaLines = wrapText(ctx, line.meta, CONTENT - amountWidth)
      metaLines.forEach((text, index) => {
        ctx.fillText(text, PAD, nextY + 1 + index * 13)
      })
      nextY += metaLines.length * 13 + 1
    }
    y = nextY + 10
  }

  y += 2
  dashedRule(ctx, y)
  y += 16

  for (const total of data.totals) {
    if (total.emphasis) {
      ctx.fillStyle = SURFACE
      roundedRect(ctx, PAD - 10, y - 6, CONTENT + 20, 34, 8)
      ctx.fill()
      setFont(ctx, 700, 12)
      ctx.fillStyle = INK
      ctx.fillText(total.label, PAD, y + 4)
      setFont(ctx, 800, 17)
      ctx.fillText(total.value, WIDTH - PAD - ctx.measureText(total.value).width, y)
      y += 30
      continue
    }
    setFont(ctx, 500, 11)
    ctx.fillStyle = MUTED
    ctx.fillText(total.label, PAD, y)
    setFont(ctx, 600, 11.5)
    ctx.fillStyle = INK
    ctx.fillText(total.value, WIDTH - PAD - ctx.measureText(total.value).width, y)
    y += 18
  }

  y += 12
  dashedRule(ctx, y)
  y += 16

  setFont(ctx, 700, 9.5)
  ctx.fillStyle = SOFT
  ctx.fillText(data.statusTitle.toUpperCase(), PAD, y)
  y += 18

  for (const status of data.statuses) {
    const tone = TONE_STYLES[status.tone]
    setFont(ctx, 500, 10.5)
    ctx.fillStyle = MUTED
    ctx.fillText(status.label, PAD, y + 2)

    setFont(ctx, 700, 10)
    const chipWidth = ctx.measureText(status.value).width + 20
    const chipX = WIDTH - PAD - chipWidth
    ctx.fillStyle = tone.background
    roundedRect(ctx, chipX, y - 1, chipWidth, 20, 10)
    ctx.fill()
    ctx.fillStyle = tone.color
    ctx.fillText(status.value, chipX + 10, y + 4)
    y += 26
  }

  y += 10
  setFont(ctx, 500, 10)
  ctx.fillStyle = MUTED
  const noteLines = wrapText(ctx, data.note, CONTENT)
  noteLines.forEach((line, index) => {
    ctx.fillText(line, PAD, y + index * 15)
  })
  y += noteLines.length * 15 + 12

  dashedRule(ctx, y)
  y += 14

  setFont(ctx, 500, 9)
  ctx.fillStyle = SOFT
  const footerLines = wrapText(ctx, data.footer, CONTENT)
  footerLines.forEach((line, index) => {
    ctx.fillText(line, PAD, y + index * 13)
  })
  y += footerLines.length * 13 + 26

  const crop = document.createElement('canvas')
  crop.width = canvas.width
  crop.height = Math.ceil(y * SCALE)
  const cropCtx = crop.getContext('2d')
  if (!cropCtx) throw new Error('pay-slip-canvas-unavailable')
  cropCtx.drawImage(canvas, 0, 0)
  return crop
}

const toBlob = (canvas: HTMLCanvasElement): Promise<Blob> =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error('pay-slip-export-failed'))), 'image/png')
  })

async function ensureFonts() {
  if (typeof document === 'undefined' || !document.fonts) return
  try {
    await Promise.all([
      document.fonts.load('600 20px "Noto Sans Myanmar"'),
      document.fonts.load('700 20px "DM Sans"'),
    ])
    await document.fonts.ready
  } catch {
    // Fall back to whatever the browser resolved; the slip still renders.
  }
}

function loadLogo(): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const logo = new Image()
    logo.onload = () => resolve(logo)
    logo.onerror = () => reject(new Error('pay-slip-logo-unavailable'))
    logo.src = `${import.meta.env.BASE_URL}max-x-logo-on-light.png`
  })
}

/** Draws the slip and hands the PNG to the browser download manager. */
export async function downloadPaySlipImage(data: PaySlipData): Promise<string> {
  if (typeof document === 'undefined') throw new Error('pay-slip-unsupported')
  const [logo] = await Promise.all([loadLogo(), ensureFonts()])
  const canvas = renderSlip(data, logo)
  const blob = await toBlob(canvas)
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url

  // Older iOS Safari ignores `download`; opening the PNG still lets the customer
  // long-press → "Save to Photos", which is how most buyers forward the slip.
  if ('download' in link) {
    link.download = data.fileName
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
    window.setTimeout(() => URL.revokeObjectURL(url), 4000)
  } else {
    window.open(url, '_blank', 'noopener')
    window.setTimeout(() => URL.revokeObjectURL(url), 60000)
  }

  return data.fileName
}
