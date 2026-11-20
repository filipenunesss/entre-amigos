import { encode } from 'uqr'
import { defineCopy, type Locale } from '@/i18n/locale'
import { formatBudget, formatShortDate } from '@/lib/format'

export interface MatchCardData {
  locale: Locale
  groupName: string
  receiverName: string
  wishlist: string | null
  notes: string | null
  budgetCents: number | null
  eventDate: string | null
  inviteCode: string
  link: string
}

const copy = defineCopy({
  pt: {
    kicker: 'Amigo secreto',
    youDrew: 'Parabéns, você tirou',
    upTo: (budget: string) => `Até ${budget}`,
    exchange: (date: string) => `Troca em ${date}`,
    wishlist: 'Lista de desejos',
    emptyWishlist: 'Ainda sem lista. Escaneie o QR code para conferir depois.',
    linkTitle: 'Seu link pessoal',
    linkText: 'Escaneie para voltar à sua página e ver a lista atualizada.',
    codeTitle: 'Código do grupo',
    codeHint: 'Neste celular, você também pode digitar o código na página inicial.',
    taglineStart: 'O segredo está em ',
    taglineEnd: 'quem você tira.',
  },
  en: {
    kicker: 'Secret santa',
    youDrew: 'Congrats, you drew',
    upTo: (budget: string) => `Up to ${budget}`,
    exchange: (date: string) => `Exchange on ${date}`,
    wishlist: 'Wishlist',
    emptyWishlist: 'No wishlist yet. Scan the QR code to check later.',
    linkTitle: 'Your personal link',
    linkText: 'Scan to get back to your page and see the latest wishlist.',
    codeTitle: 'Group code',
    codeHint: 'On this phone, you can also enter the code on the home page.',
    taglineStart: 'The secret is in ',
    taglineEnd: 'who you draw.',
  },
})

const W = 1080
const H = 1920
const FONT = '"Inter Variable", system-ui, -apple-system, sans-serif'
const MONO = 'ui-monospace, "SF Mono", Menlo, Consolas, monospace'

const CARD = { x: 120, y: 480, w: 840, h: 1260, r: 56, pad: 64 }
const PERFORATION = CARD.y + CARD.h - 340

const color = {
  label: '#1d1d1f',
  secondary: '#6e6e73',
  tertiary: '#86868b',
  separator: '#d2d2d7',
  fill: '#f5f5f7',
  accent: '#0071e3',
}

const gradients = {
  warm: ['#ff5c5c', '#ff9f0a'],
  blue: ['#0a84ff', '#5e5ce6'],
  pink: ['#bf5af2', '#ff375f'],
} as const

type Ctx = CanvasRenderingContext2D

function font(ctx: Ctx, weight: number, size: number, family = FONT) {
  ctx.font = `${weight} ${size}px ${family}`
}

function linear(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: readonly string[]) {
  const gradient = ctx.createLinearGradient(x0, y0, x1, y1)
  stops.forEach((stop, index) => gradient.addColorStop(index / (stops.length - 1), stop))
  return gradient
}

function trackedWidth(ctx: Ctx, text: string, tracking: number) {
  return [...text].reduce((sum, char) => sum + ctx.measureText(char).width, 0) + tracking * (text.length - 1)
}

function drawTracked(ctx: Ctx, text: string, x: number, y: number, tracking: number, align: 'left' | 'center' = 'left') {
  const previous = ctx.textAlign
  ctx.textAlign = 'left'
  let cursor = align === 'center' ? x - trackedWidth(ctx, text, tracking) / 2 : x
  for (const char of text) {
    ctx.fillText(char, cursor, y)
    cursor += ctx.measureText(char).width + tracking
  }
  ctx.textAlign = previous
}

function wrap(ctx: Ctx, text: string, maxWidth: number) {
  const lines: string[] = []
  for (const paragraph of text.split('\n')) {
    const words = paragraph.trim().split(/\s+/).filter(Boolean)
    if (!words.length) continue
    let line = ''
    for (const word of words) {
      const candidate = line ? `${line} ${word}` : word
      if (ctx.measureText(candidate).width <= maxWidth) {
        line = candidate
        continue
      }
      if (line) lines.push(line)
      line = word
      while (ctx.measureText(line).width > maxWidth) {
        let cut = line.length - 1
        while (cut > 1 && ctx.measureText(line.slice(0, cut)).width > maxWidth) cut--
        lines.push(line.slice(0, cut))
        line = line.slice(cut)
      }
    }
    if (line) lines.push(line)
  }
  return lines
}

function clamp(ctx: Ctx, lines: string[], maxLines: number, maxWidth: number) {
  if (lines.length <= maxLines) return lines
  const kept = lines.slice(0, maxLines)
  let last = kept[maxLines - 1] ?? ''
  while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.slice(0, -1)
  kept[maxLines - 1] = `${last.trimEnd()}…`
  return kept
}

function drawBackground(ctx: Ctx) {
  ctx.fillStyle = linear(ctx, 0, 0, 0, H, ['#2a2766', '#131136'])
  ctx.fillRect(0, 0, W, H)

  const glows: [number, number, number, string][] = [
    [920, 360, 720, 'rgba(94, 92, 230, 0.38)'],
    [80, 1500, 760, 'rgba(191, 90, 242, 0.24)'],
  ]
  for (const [x, y, radius, tint] of glows) {
    const glow = ctx.createRadialGradient(x, y, 0, x, y, radius)
    glow.addColorStop(0, tint)
    glow.addColorStop(1, 'rgba(19, 17, 54, 0)')
    ctx.fillStyle = glow
    ctx.fillRect(0, 0, W, H)
  }

  ctx.fillStyle = 'rgba(255, 255, 255, 0.07)'
  for (let y = 20; y < H; y += 40) {
    for (let x = 20; x < W; x += 40) {
      ctx.beginPath()
      ctx.arc(x, y, 1.6, 0, Math.PI * 2)
      ctx.fill()
    }
  }
}

function drawLogo(ctx: Ctx, x: number, y: number, size: number) {
  const scale = size / 64
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(scale, scale)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 24
  ctx.shadowOffsetY = 6
  ctx.fillStyle = linear(ctx, 0, 0, 0, 64, ['#2a2766', '#131136'])
  ctx.beginPath()
  ctx.roundRect(0, 0, 64, 64, 15)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.12)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.translate(0.5, 0)
  ctx.lineWidth = 5.5
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.strokeStyle = '#ff5c5c'
  ctx.stroke(new Path2D('M30 14l15 36'))
  ctx.strokeStyle = '#ffffff'
  ctx.stroke(new Path2D('M46 14H30L17 50h16M23.5 32h14'))
  ctx.restore()
}

function drawGiftIcon(ctx: Ctx, cx: number, cy: number, size: number) {
  const scale = size / 24
  ctx.save()
  ctx.translate(cx - size / 2, cy - size / 2)
  ctx.scale(scale, scale)
  ctx.strokeStyle = '#ffffff'
  ctx.lineWidth = 2
  ctx.lineCap = 'round'
  ctx.lineJoin = 'round'
  ctx.stroke(new Path2D('M12 7v14'))
  ctx.stroke(new Path2D('M20 11v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8'))
  ctx.stroke(new Path2D('M7.5 7a1 1 0 0 1 0-5A4.8 8 0 0 1 12 7a4.8 8 0 0 1 4.5-5 1 1 0 0 1 0 5'))
  ctx.beginPath()
  ctx.roundRect(3, 7, 18, 4, 1)
  ctx.stroke()
  ctx.restore()
}

function drawHeader(ctx: Ctx, data: MatchCardData) {
  const t = copy[data.locale]
  drawLogo(ctx, 90, 80, 96)
  ctx.textBaseline = 'middle'
  font(ctx, 700, 50)
  let x = 216
  for (const [part, fill] of [['entr', '#ffffff'], ['a', '#ff5c5c'], ['migos', '#ffffff']] as const) {
    ctx.fillStyle = fill
    drawTracked(ctx, part, x, 128, -2)
    x += trackedWidth(ctx, part, -2) - 2
  }
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = 'rgba(255, 255, 255, 0.6)'
  font(ctx, 700, 26)
  drawTracked(ctx, t.kicker.toUpperCase(), 92, 258, 5)

  ctx.fillStyle = '#ffffff'
  font(ctx, 800, 64)
  const single = wrap(ctx, data.groupName, W - 180).length === 1
  if (!single) font(ctx, 800, 50)
  const lines = clamp(ctx, wrap(ctx, data.groupName, W - 180), 2, W - 180)
  lines.forEach((line, index) => ctx.fillText(line, 90, (single ? 334 : 318) + index * 60))
}

function drawBackCard(ctx: Ctx, angle: number, dx: number, dy: number, stops: readonly string[]) {
  const cx = CARD.x + CARD.w / 2
  const cy = CARD.y + CARD.h / 2
  ctx.save()
  ctx.translate(cx + dx, cy + dy)
  ctx.rotate((angle * Math.PI) / 180)
  ctx.shadowColor = 'rgba(0, 0, 0, 0.35)'
  ctx.shadowBlur = 60
  ctx.shadowOffsetY = 24
  ctx.fillStyle = linear(ctx, -CARD.w / 2, -CARD.h / 2, CARD.w / 2, CARD.h / 2, stops)
  ctx.beginPath()
  ctx.roundRect(-CARD.w / 2, -CARD.h / 2, CARD.w, CARD.h, CARD.r)
  ctx.fill()
  ctx.restore()
}

function drawQr(ctx: Ctx, text: string, x: number, y: number, box: number) {
  const { data, size } = encode(text, { ecc: 'M', border: 0 })
  const module = Math.floor(box / size)
  const offsetX = x + (box - module * size) / 2
  const offsetY = y + (box - module * size) / 2
  const finders = [
    [0, 0],
    [size - 7, 0],
    [0, size - 7],
  ]
  const inFinder = (row: number, col: number) =>
    finders.some(([fx = 0, fy = 0]) => col >= fx && col < fx + 7 && row >= fy && row < fy + 7)

  ctx.fillStyle = color.label
  data.forEach((cells, row) =>
    cells.forEach((dark, col) => {
      if (!dark || inFinder(row, col)) return
      ctx.beginPath()
      ctx.roundRect(offsetX + col * module, offsetY + row * module, module, module, module * 0.3)
      ctx.fill()
    }),
  )

  for (const [fx = 0, fy = 0] of finders) {
    const px = offsetX + fx * module
    const py = offsetY + fy * module
    ctx.beginPath()
    ctx.roundRect(px, py, module * 7, module * 7, module * 2)
    ctx.roundRect(px + module, py + module, module * 5, module * 5, module * 1.3)
    ctx.fill('evenodd')
    ctx.beginPath()
    ctx.roundRect(px + module * 2, py + module * 2, module * 3, module * 3, module * 0.9)
    ctx.fill()
  }
}

function fitName(ctx: Ctx, name: string, maxWidth: number) {
  for (let size = 104; size >= 56; size -= 4) {
    font(ctx, 800, size)
    const lines = wrap(ctx, name, maxWidth)
    if (lines.length === 1 || (lines.length === 2 && size <= 92) || (lines.length === 3 && size <= 68)) return { size, lines }
  }
  font(ctx, 800, 56)
  return { size: 56, lines: clamp(ctx, wrap(ctx, name, maxWidth), 3, maxWidth) }
}

function chip(ctx: Ctx, text: string) {
  font(ctx, 600, 28)
  return { text, width: ctx.measureText(text).width + 52 }
}

function drawFrontCard(data: MatchCardData) {
  const t = copy[data.locale]
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponível')

  const left = CARD.x + CARD.pad
  const inner = CARD.w - CARD.pad * 2
  const center = CARD.x + CARD.w / 2

  ctx.fillStyle = '#ffffff'
  ctx.beginPath()
  ctx.roundRect(CARD.x, CARD.y, CARD.w, CARD.h, CARD.r)
  ctx.fill()

  font(ctx, 700, 30)
  const kicker = t.youDrew.toUpperCase()
  const kickerWidth = trackedWidth(ctx, kicker, 6)
  ctx.fillStyle = color.tertiary
  drawTracked(ctx, kicker, center, CARD.y + 140, 6, 'center')
  const barY = CARD.y + 130
  ctx.fillStyle = linear(ctx, center - kickerWidth / 2 - 92, 0, center - kickerWidth / 2 - 28, 0, gradients.warm)
  ctx.beginPath()
  ctx.roundRect(center - kickerWidth / 2 - 92, barY, 64, 8, 4)
  ctx.fill()
  ctx.fillStyle = linear(ctx, center + kickerWidth / 2 + 28, 0, center + kickerWidth / 2 + 92, 0, gradients.warm)
  ctx.beginPath()
  ctx.roundRect(center + kickerWidth / 2 + 28, barY, 64, 8, 4)
  ctx.fill()

  const name = fitName(ctx, data.receiverName, inner)
  ctx.fillStyle = color.label
  ctx.textAlign = 'center'
  let cursor = CARD.y + 190 + name.size * 0.92
  name.lines.forEach((line, index) => {
    if (index > 0) cursor += name.size * 1.06
    ctx.fillText(line, center, cursor)
  })
  ctx.textAlign = 'left'
  cursor += 44

  const budget = formatBudget(data.budgetCents)
  const date = formatShortDate(data.eventDate, data.locale)
  const chips = [budget && chip(ctx, t.upTo(budget)), date && chip(ctx, t.exchange(date))].filter((item) => !!item)
  if (chips.length) {
    const gap = 14
    const total = chips.reduce((sum, item) => sum + item.width, 0) + gap * (chips.length - 1)
    let x = center - total / 2
    font(ctx, 600, 28)
    ctx.textBaseline = 'middle'
    for (const item of chips) {
      ctx.fillStyle = color.fill
      ctx.beginPath()
      ctx.roundRect(x, cursor, item.width, 60, 30)
      ctx.fill()
      ctx.fillStyle = color.secondary
      ctx.fillText(item.text, x + 26, cursor + 31)
      x += item.width + gap
    }
    ctx.textBaseline = 'alphabetic'
    cursor += 60
  }

  const boxBottom = PERFORATION - 56
  const boxPad = 32
  const lineHeight = 42
  const textWidth = inner - boxPad * 2
  const boxFor = (lines: number) => boxPad * 2 + 50 + lines * lineHeight
  const noteLineHeight = 38
  const noteTextWidth = inner - 52
  const noteFor = (lines: number) => (lines ? (chips.length ? 14 : 0) + 22 + lines * noteLineHeight : 0)
  const available = boxBottom - cursor - 40

  font(ctx, 600, 28)
  const allNotes = data.notes ? wrap(ctx, data.notes, noteTextWidth) : []
  font(ctx, 500, 30)
  const allWish = wrap(ctx, data.wishlist ?? t.emptyWishlist, textWidth)

  const wishMin = Math.min(allWish.length, 2)
  let notesCount = Math.min(allNotes.length, 4)
  while (notesCount > 1 && noteFor(notesCount) + boxFor(wishMin) > available) notesCount--
  if (notesCount === 1 && noteFor(1) + boxFor(1) > available) notesCount = 0

  if (notesCount) {
    font(ctx, 600, 28)
    const noteLines = clamp(ctx, allNotes, notesCount, noteTextWidth)
    const widest = Math.max(...noteLines.map((line) => ctx.measureText(line).width))
    const noteWidth = Math.min(inner, widest + 52)
    const noteHeight = 22 + noteLines.length * noteLineHeight
    const noteX = center - noteWidth / 2
    const noteTop = cursor + (chips.length ? 14 : 0)
    ctx.fillStyle = color.fill
    ctx.beginPath()
    ctx.roundRect(noteX, noteTop, noteWidth, noteHeight, noteLines.length > 1 ? 28 : 30)
    ctx.fill()
    ctx.fillStyle = color.secondary
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'center'
    noteLines.forEach((line, index) => ctx.fillText(line, center, noteTop + 31 + index * noteLineHeight))
    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    cursor = noteTop + noteHeight
  }

  const boxTop = cursor + 40
  const maxLines = Math.max(1, Math.floor((boxBottom - boxTop - boxFor(0)) / lineHeight))
  font(ctx, 500, 30)
  const wishLines = clamp(ctx, allWish, maxLines, textWidth)
  const boxHeight = Math.min(boxBottom - boxTop, boxFor(wishLines.length))

  ctx.fillStyle = color.fill
  ctx.beginPath()
  ctx.roundRect(left, boxTop, inner, boxHeight, 32)
  ctx.fill()
  ctx.fillStyle = color.tertiary
  font(ctx, 700, 22)
  drawTracked(ctx, t.wishlist.toUpperCase(), left + boxPad, boxTop + boxPad + 20, 4)
  ctx.fillStyle = data.wishlist ? color.label : color.secondary
  font(ctx, 500, 30)
  wishLines.forEach((line, index) => ctx.fillText(line, left + boxPad, boxTop + boxPad + 50 + 30 + index * lineHeight))

  ctx.save()
  ctx.globalCompositeOperation = 'destination-out'
  for (const x of [CARD.x, CARD.x + CARD.w]) {
    ctx.beginPath()
    ctx.arc(x, PERFORATION, 30, 0, Math.PI * 2)
    ctx.fill()
  }
  ctx.restore()
  ctx.strokeStyle = color.separator
  ctx.lineWidth = 3
  ctx.lineCap = 'round'
  ctx.setLineDash([2, 16])
  ctx.beginPath()
  ctx.moveTo(CARD.x + 58, PERFORATION)
  ctx.lineTo(CARD.x + CARD.w - 58, PERFORATION)
  ctx.stroke()
  ctx.setLineDash([])

  const qrBox = 236
  const qrY = PERFORATION + 32
  drawQr(ctx, data.link, left, qrY, qrBox)

  const textX = left + qrBox + 44
  const textMax = CARD.x + CARD.w - CARD.pad - textX
  ctx.fillStyle = color.accent
  font(ctx, 700, 22)
  drawTracked(ctx, t.linkTitle.toUpperCase(), textX, qrY + 26, 4)
  ctx.fillStyle = color.secondary
  font(ctx, 500, 26)
  clamp(ctx, wrap(ctx, t.linkText, textMax), 2, textMax).forEach((line, index) =>
    ctx.fillText(line, textX, qrY + 68 + index * 36),
  )

  const pillY = qrY + 132
  font(ctx, 700, 18)
  const codeLabel = t.codeTitle.toUpperCase()
  const codeLabelWidth = trackedWidth(ctx, codeLabel, 3)
  font(ctx, 600, 26, MONO)
  const codeWidth = ctx.measureText(data.inviteCode).width
  ctx.fillStyle = color.fill
  ctx.beginPath()
  ctx.roundRect(textX, pillY, codeLabelWidth + codeWidth + 64, 50, 25)
  ctx.fill()
  ctx.textBaseline = 'middle'
  ctx.fillStyle = color.tertiary
  font(ctx, 700, 18)
  drawTracked(ctx, codeLabel, textX + 22, pillY + 26, 3)
  ctx.fillStyle = color.label
  font(ctx, 600, 26, MONO)
  ctx.fillText(data.inviteCode, textX + 22 + codeLabelWidth + 20, pillY + 26)
  ctx.textBaseline = 'alphabetic'

  const hintMax = textMax - 70
  ctx.fillStyle = color.tertiary
  font(ctx, 500, 22)
  clamp(ctx, wrap(ctx, t.codeHint, hintMax), 2, hintMax).forEach((line, index) =>
    ctx.fillText(line, textX, pillY + 84 + index * 30),
  )

  return canvas
}

function drawSticker(ctx: Ctx) {
  const size = 136
  ctx.save()
  ctx.translate(CARD.x + CARD.w - 24, CARD.y + CARD.h - 40)
  ctx.rotate((12 * Math.PI) / 180)
  ctx.shadowColor = 'rgba(19, 17, 54, 0.45)'
  ctx.shadowBlur = 40
  ctx.shadowOffsetY = 14
  ctx.fillStyle = linear(ctx, -size / 2, -size / 2, size / 2, size / 2, gradients.pink)
  ctx.beginPath()
  ctx.roundRect(-size / 2, -size / 2, size, size, 36)
  ctx.fill()
  ctx.shadowColor = 'transparent'
  drawGiftIcon(ctx, 0, 0, 72)
  ctx.restore()
}

function drawTagline(ctx: Ctx, locale: Locale) {
  const t = copy[locale]
  font(ctx, 800, 46)
  const startWidth = ctx.measureText(t.taglineStart).width
  const endWidth = ctx.measureText(t.taglineEnd).width
  const x = (W - startWidth - endWidth) / 2
  const y = 1852
  ctx.fillStyle = '#ffffff'
  ctx.fillText(t.taglineStart, x, y)
  ctx.fillStyle = linear(ctx, x + startWidth, 0, x + startWidth + endWidth, 0, gradients.warm)
  ctx.fillText(t.taglineEnd, x + startWidth, y)
}

async function loadFonts(sample: string) {
  if (!document.fonts) return
  await Promise.all(
    [500, 600, 700, 800].map((weight) => document.fonts.load(`${weight} 40px "Inter Variable"`, sample).catch(() => [])),
  )
}

export async function renderMatchCard(data: MatchCardData) {
  await loadFonts(`${data.groupName}${data.receiverName}${data.wishlist ?? ''}ÁÉÍÓÚÃÕÇáéíóúãõç`)

  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) throw new Error('Canvas indisponível')

  drawBackground(ctx)
  drawHeader(ctx, data)
  drawBackCard(ctx, -7, -34, 10, gradients.blue)
  drawBackCard(ctx, 6, 34, -14, gradients.pink)

  ctx.save()
  ctx.shadowColor = 'rgba(10, 8, 40, 0.5)'
  ctx.shadowBlur = 70
  ctx.shadowOffsetY = 30
  ctx.drawImage(drawFrontCard(data), 0, 0)
  ctx.restore()

  drawSticker(ctx)
  drawTagline(ctx, data.locale)

  return canvas.toDataURL('image/png')
}

export function matchCardFileName(groupName: string) {
  const slug = groupName
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
  return `amigo-secreto${slug ? `-${slug}` : ''}.png`
}
