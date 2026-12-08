import { LOGO_LARGE, artSvg } from '@/features/recap/lib/assets'
import {
  H,
  W,
  ellipseGlow,
  fit,
  font,
  loadFonts,
  loadGlass,
  loadImage,
  makeCanvas,
  rgba,
  roundRect,
  toPng,
  clip,
  wrap,
} from '@/features/recap/lib/canvasKit'
import { heroAmount, percent } from '@/features/recap/lib/recapCopy'
import { fmt, fmtHidden } from '@/shared/lib/money/money'

import { YEAR_GROUND, YEAR_TEXT, YEAR_THEMES } from './yearTheme'

import type { YearWrapped } from './yearData'

/**
 * The yearly Wrapped's cards to share: 1080 by 1920, a story's size, all on
 * the last slide's ground (Spendr's blue rings, still), with every word in
 * white. The ring sweeps across the top and a disc fills the bottom right,
 * so the words start under the ring and keep to the left lower down.
 *
 *   summary      the amount kept (or spent) and four rows: the personality,
 *                the top category, the go-to place, the days logged
 *   spent        when the year was kept: everything spent, the biggest and
 *                lightest months, the biggest buy, the purchases
 *   personality  who you were, with its glass picture and its line
 *   top          your five biggest categories, as shares, with no amounts
 *
 * Hide amounts takes every peso out of the summary and the spent card: the
 * figure becomes its share of what came in, or dots when there is no share
 * to give, and the spent card's rows keep their names. The other two have
 * no amounts to hide.
 */

/** The words' edges on a 1080 by 1920 card. */
const L = 120
const R = W - 120
const IW = R - L
/** Labels and lines under a figure: white, quieter. */
const SOFT = 'rgba(255, 255, 255, 0.7)'
const BLUE = YEAR_THEMES.blue

interface CardInput {
  y: YearWrapped
  currency: string
  hideAmounts?: boolean
  /** The ground without its picture: the second try when the first fails. */
  plain?: boolean
}

/**
 * Letters closer together, where the browser can (Safari before 18 cannot,
 * and keeps its own spacing). Figures get more, words a little.
 */
function track(g: CanvasRenderingContext2D, px: number) {
  try {
    if ('letterSpacing' in g) g.letterSpacing = `${px}px`
  } catch {
    /* keeps its own spacing */
  }
}

/**
 * The card's ground: the last slide's rings in Spendr's blue, blurred, with
 * soft blue washes and grain, as one picture made ahead of time.
 *
 * It used to be painted on the phone - a WebGL still of the field, a blur
 * worked out by hand, grain laid over - and an iPhone kept refusing it,
 * even after 1.3.1's fixes. The ground is the same on every card and every
 * year, so it was drawn once instead, in Chrome, by the code that used to
 * paint it (makeGround and paintGround in this file as of 1a49f6a), and the
 * card only lays its words over it. To change the look, run that code again
 * and save its 1080 by 1920 canvas as WebP.
 */
const GROUND_IMAGE = '/wrapped/year-card-ground.webp'

/** Soft pools of the field's blues where the ring and the disc would be. */
function plainPools(g: CanvasRenderingContext2D) {
  const pool = (hex: string, a: number) =>
    [
      [0, rgba(hex, a)],
      [0.55, rgba(hex, a * 0.45)],
      [1, rgba(hex, 0)],
    ] as Array<[number, string]>
  ellipseGlow(g, W * 0.6, -H * 0.06, W * 0.95, H * 0.22, pool(BLUE.ramp[3], 0.9))
  ellipseGlow(g, W * 1.05, H * 1.02, W * 0.75, H * 0.3, pool(BLUE.ramp[5], 0.9))
}

/**
 * The card's ground: the picture, or, when it cannot be had (offline before
 * it was ever fetched) or the card is being drawn plain, the ground's colour
 * and soft pools of its blues.
 */
async function paintGround(g: CanvasRenderingContext2D, plain = false) {
  g.fillStyle = YEAR_GROUND
  g.fillRect(0, 0, W, H)
  const picture = plain ? null : await loadImage(GROUND_IMAGE)
  if (picture) g.drawImage(picture, 0, 0, W, H)
  else plainPools(g)
}

/**
 * The card's head, under the ring: Spendr's mark and whose year it is.
 */
function drawHead(g: CanvasRenderingContext2D, logo: HTMLImageElement | null, text: string) {
  const y = 600
  if (logo) {
    g.save()
    roundRect(g, L, y - 50, 68, 68, 19)
    g.clip()
    g.drawImage(logo, L, y - 50, 68, 68)
    g.restore()
  }
  g.fillStyle = SOFT
  g.font = font('600', 36)
  track(g, -0.5)
  g.fillText(clip(g, text, IW - 92), L + 92, y)
}

/** Spendr's website, at the foot of every card, for whoever sees it shared. */
export const SITE = 'get-spendr.vercel.app'

/**
 * The card's foot: where to get Spendr, bottom left, on the dark side of the disc.
 */
function drawFoot(g: CanvasRenderingContext2D) {
  g.fillStyle = YEAR_TEXT
  g.font = font('600', 34)
  track(g, -0.5)
  g.fillText(SITE, L, 1800)
}

/**
 * The finished card as a PNG, and then its canvas sized to nothing: an
 * iPhone keeps a canvas's memory until then, and a few 1080 by 1920 cards
 * left waiting for the collector are enough for it to refuse the next one.
 */
async function finish(canvas: HTMLCanvasElement) {
  try {
    return await toPng(canvas)
  } finally {
    canvas.width = canvas.height = 0
  }
}

/** The card being drawn now: the next one waits for it. */
let queue: Promise<unknown> = Promise.resolve()

/**
 * One card at a time. The last slide draws every card at once, and the share
 * sheet one more, which on an iPhone is more canvas memory than it allows.
 */
const oneAtATime =
  (draw: (input: CardInput) => Promise<Blob>): ((input: CardInput) => Promise<Blob>) =>
  input => {
    const next = queue.then(() => withPlainRetry(draw, input))
    queue = next.catch(() => {})
    return next
  }

const reason = (e: unknown) => (e instanceof Error ? `${e.name}: ${e.message}` : String(e))

/**
 * A card that fails is drawn again on the plain ground, without the picture
 * under it: a plainer card beats none. If that fails too, the error says
 * why both did, for the share sheet to show the developer.
 */
async function withPlainRetry(draw: (input: CardInput) => Promise<Blob>, input: CardInput): Promise<Blob> {
  try {
    return await draw(input)
  } catch (first) {
    console.warn('[yearPicture] card failed, drawing it on the plain ground', first)
    try {
      return await draw({ ...input, plain: true })
    } catch (second) {
      throw new Error(`${reason(first)} / plain: ${reason(second)}`, { cause: second })
    }
  }
}

export const renderYearPicture = oneAtATime((input: CardInput) => drawYearPicture(input))
export const renderSpentPicture = oneAtATime((input: CardInput) => drawSpentPicture(input))
export const renderPersonalityPicture = oneAtATime((input: CardInput) => drawPersonalityPicture(input))
export const renderTopPicture = oneAtATime((input: CardInput) => drawTopPicture(input))

async function drawYearPicture({ y, currency, hideAmounts = false, plain = false }: CardInput): Promise<Blob> {
  const r = y.recap
  const kept = r.net > 0
  const rows = [
    { label: 'I was', value: y.personality.top.name },
    r.categories[0]
      ? { label: 'Top category', value: `${r.categories[0].name}, ${percent(r.categories[0].share)}` }
      : null,
    r.goTo ? { label: 'Go-to place', value: `${r.goTo.label}, ${r.goTo.count} visits` } : null,
    { label: 'Days logged', value: `${r.daysLogged} of ${r.trackedDays}` },
  ].filter(x => x !== null)

  // Hidden, the amount becomes its share of what came in; with nothing in, dots.
  const share = r.income > 0 ? (kept ? r.net : r.spent) / r.income : null
  const hero = !hideAmounts
    ? heroAmount(kept ? r.net : r.spent, currency)
    : share != null
      ? percent(share)
      : fmtHidden(currency)
  const under = !hideAmounts
    ? kept && r.savingsRate != null
      ? `${percent(r.savingsRate)} of what came in`
      : ''
    : share != null
      ? 'of what came in'
      : ''
  const label = kept ? `Kept in ${r.year}` : `Spent in ${r.year}`
  return drawFigureCard({ year: r.year, label, hero, under, rows, plain })
}

/**
 * What the year cost: everything spent as the figure, then the months it
 * was most and least, the biggest buy and how many purchases. Only offered
 * when the year was kept - otherwise the first card already leads with it.
 * Hidden, the figure is its share of what came in, and the rows keep their
 * names and lose their amounts.
 */
async function drawSpentPicture({ y, currency, hideAmounts = false, plain = false }: CardInput): Promise<Blob> {
  const r = y.recap
  // Whole pesos, as the rest of the year reads: "₱3,160", never "₱3,160.00".
  const money = (v: number) => fmt(Math.round(v), currency).replace(/[.,]00$/, '')
  const share = r.income > 0 ? r.spent / r.income : null
  const hero = !hideAmounts ? money(r.spent) : share != null ? percent(share) : fmtHidden(currency)
  const under = !hideAmounts
    ? r.usualMonth > 0
      ? `${money(r.usualMonth)} in a usual month`
      : ''
    : share != null
      ? 'of what came in'
      : ''
  const withAmount = (name: string, v: number) => (hideAmounts ? name : `${name}, ${money(v)}`)
  const rows = [
    r.peak ? { label: 'Biggest month', value: withAmount(r.peak.label, r.peak.spent) } : null,
    r.lightest && r.lightest.month !== r.peak?.month
      ? { label: 'Lightest month', value: withAmount(r.lightest.label, r.lightest.spent) }
      : null,
    r.biggest
      ? { label: 'Biggest buy', value: withAmount(r.biggest.description || r.biggest.category, r.biggest.amount) }
      : null,
    r.purchaseCount > 0 ? { label: 'Purchases', value: r.purchaseCount.toLocaleString('en-US') } : null,
  ].filter(x => x !== null)
  return drawFigureCard({ year: r.year, label: `Spent in ${r.year}`, hero, under, rows, plain })
}

/**
 * A card that leads with one figure: the head, a label over the figure, a
 * line under it, then up to four rows, the way the year's first card reads.
 */
async function drawFigureCard({
  year,
  label,
  hero,
  under,
  rows,
  plain,
}: {
  year: number
  label: string
  hero: string
  under: string
  rows: Array<{ label: string; value: string }>
  plain: boolean
}): Promise<Blob> {
  const head = `My ${year} in Spendr`
  const words = [head, SITE, label, hero, under, ...rows.map(x => `${x.label}${x.value}`)].join(' ')
  const { canvas, g } = makeCanvas()
  const [, logo] = await Promise.all([loadFonts(words), loadImage(LOGO_LARGE), paintGround(g, plain)])

  drawHead(g, logo, head)
  g.fillStyle = SOFT
  g.font = font('500', 42)
  g.fillText(label, L, 740)
  g.fillStyle = YEAR_TEXT
  track(g, -5)
  g.fillText(fit(g, hero, '700', 156, 80, IW), L, 890)
  if (under) {
    g.fillStyle = SOFT
    g.font = font('500', 36)
    track(g, -0.5)
    g.fillText(under, L, 960)
  }

  // Lower down the disc takes the right, so the rows keep to the left.
  rows.forEach((row, i) => {
    const top = 1080 + i * 132
    g.fillStyle = SOFT
    g.font = font('500', 30)
    track(g, -0.3)
    g.fillText(row.label, L, top)
    g.fillStyle = YEAR_TEXT
    g.font = font('700', 48)
    track(g, -1.5)
    g.fillText(clip(g, row.value, IW - 160 - i * 70), L, top + 58)
  })
  drawFoot(g)
  return finish(canvas)
}

async function drawPersonalityPicture({ y, plain = false }: CardInput): Promise<Blob> {
  const p = y.personality
  const head = `My ${y.recap.year} in Spendr`
  const ART = 400
  const { canvas, g } = makeCanvas()
  const [, logo, art] = await Promise.all([
    loadFonts(
      [
        head,
        SITE,
        'My money personality',
        p.top.name,
        p.top.line,
        p.runnerUp ? `A close second: ${p.runnerUp.name}` : '',
      ].join(' '),
    ),
    loadImage(LOGO_LARGE),
    loadGlass(artSvg(p.top.art, BLUE.art, 0, ART), ART),
    paintGround(g, plain),
  ])

  drawHead(g, logo, head)
  g.fillStyle = SOFT
  g.font = font('500', 42)
  track(g, -0.5)
  g.fillText('My money personality', L, 740)
  if (art) {
    g.save()
    g.shadowColor = 'rgba(0, 0, 0, 0.32)'
    g.shadowBlur = 48
    g.shadowOffsetY = 18
    g.drawImage(art, L - 20, 780, ART, ART)
    g.restore()
  }
  g.fillStyle = YEAR_TEXT
  track(g, -3)
  g.fillText(fit(g, p.top.name, '700', 100, 60, IW), L, 1290)
  g.font = font('500', 38)
  track(g, -0.5)
  // The line keeps to the left of the disc.
  wrap(g, p.top.line, IW - 220, 3).forEach((line, i) => g.fillText(line, L, 1370 + i * 52))
  if (p.runnerUp) {
    g.fillStyle = SOFT
    g.font = font('500', 32)
    g.fillText(clip(g, `A close second: ${p.runnerUp.name}`, IW - 340), L, 1560)
  }
  drawFoot(g)
  return finish(canvas)
}

async function drawTopPicture({ y, plain = false }: CardInput): Promise<Blob> {
  const r = y.recap
  const head = `My ${r.year} in Spendr`
  const rows = r.categories.slice(0, 5)
  const { canvas, g } = makeCanvas()
  const [, logo] = await Promise.all([
    loadFonts([head, SITE, 'Where my money went', ...rows.map(c => `${c.name}${percent(c.share)}`), '12345'].join(' ')),
    loadImage(LOGO_LARGE),
    paintGround(g, plain),
  ])

  drawHead(g, logo, head)
  g.fillStyle = YEAR_TEXT
  g.font = font('700', 60)
  track(g, -2)
  g.fillText('Where my money went', L, 740)
  const max = rows[0]?.share || 1
  rows.forEach((c, i) => {
    const top = 800 + i * 150
    // The first row at full white, the rest a step quieter.
    const ink = i === 0 ? YEAR_TEXT : 'rgba(255, 255, 255, 0.82)'
    const right = R
    g.fillStyle = SOFT
    g.font = font('600', 40)
    track(g, -1)
    g.fillText(String(i + 1), L, top + 64)
    g.fillStyle = ink
    const pct = percent(c.share)
    g.font = font('700', 44)
    track(g, -1.5)
    const sw = g.measureText(pct).width
    g.textAlign = 'right'
    g.fillText(pct, right, top + 64)
    g.textAlign = 'left'
    g.font = font('700', 50)
    g.fillText(clip(g, c.name, right - L - 64 - sw - 30), L + 64, top + 66)
    g.save()
    g.fillStyle = 'rgba(255, 255, 255, 0.14)'
    roundRect(g, L + 64, top + 94, right - L - 64, 10, 5)
    g.fill()
    g.fillStyle = ink
    roundRect(g, L + 64, top + 94, Math.max(10, (right - L - 64) * (c.share / max)), 10, 5)
    g.fill()
    g.restore()
  })
  drawFoot(g)
  return finish(canvas)
}

/** What a card is saved as. */
export const yearPictureName = (year: number, card = 'summary') =>
  card === 'summary' ? `spendr-wrapped-${year}.png` : `spendr-wrapped-${year}-${card}.png`

/**
 * The cards, in the order the last slide shows them. The spent card only
 * when the year was kept, and the top categories card only when there are
 * categories to show.
 */
export function yearCards(y: YearWrapped) {
  return [
    { id: 'summary', name: 'Your year', render: renderYearPicture },
    // When the year was kept, what it cost has a card of its own.
    ...(y.recap.net > 0 && y.recap.spent > 0
      ? [{ id: 'spent', name: 'What you spent', render: renderSpentPicture }]
      : []),
    { id: 'personality', name: 'Your money personality', render: renderPersonalityPicture },
    ...(y.recap.categories.length ? [{ id: 'top', name: 'Your top categories', render: renderTopPicture }] : []),
  ]
}
