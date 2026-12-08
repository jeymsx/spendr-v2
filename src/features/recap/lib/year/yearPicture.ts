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
import { fmtHidden } from '@/shared/lib/money/money'

import { fieldStill, grainTile } from './fieldGl'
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
 *   personality  who you were, with its glass picture and its line
 *   top          your five biggest categories, as shares, with no amounts
 *
 * Hide amounts takes every peso out of the summary: the amount becomes its
 * share of what came in, or dots when there is no share to give. The other
 * two have no amounts to hide.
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
  /** The ground without WebGL, blur or grain: the second try when the first fails. */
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
 * A soft blur, worked out by hand: a 3 by 3 box, run `passes` times across and
 * down, which comes out close to a Gaussian. Used in place of the canvas's
 * own filter, which an iPhone's Safari either lacks or failed to draw with.
 *
 * @param c  small: the field still, a few hundred pixels across
 */
function softBlur(c: HTMLCanvasElement, passes: number) {
  const g = c.getContext('2d')
  if (!g) return
  const { width: w, height: h } = c
  const img = g.getImageData(0, 0, w, h)
  const a = img.data
  const b = new Uint8ClampedArray(a.length)
  for (let n = 0; n < passes; n++) {
    // Across, from a into b; then down, from b back into a. Edges repeat.
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const l = (y * w + Math.max(0, x - 1)) * 4,
          m = (y * w + x) * 4,
          r = (y * w + Math.min(w - 1, x + 1)) * 4
        for (let k = 0; k < 3; k++) b[m + k] = (a[l + k] + a[m + k] + a[r + k]) / 3
        b[m + 3] = 255
      }
    }
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const u = (Math.max(0, y - 1) * w + x) * 4,
          m = (y * w + x) * 4,
          d = (Math.min(h - 1, y + 1) * w + x) * 4
        for (let k = 0; k < 3; k++) a[m + k] = (b[u + k] + b[m + k] + b[d + k]) / 3
      }
    }
  }
  g.putImageData(img, 0, 0)
}

/** The ground is drawn at this fraction of the card and stretched: it is all soft. */
const GROUND_SCALE = 0.5

/**
 * The card's ground without its grain: the last slide's rings in Spendr's
 * blue, drawn small and blurred as the story does, with soft blue washes.
 * Without WebGL, soft pools of the same blues where the ring and the disc
 * would be. Made once and kept: every card shares it, so a phone makes one
 * WebGL context for all of them, not one a card.
 */
function makeGround(): HTMLCanvasElement | null {
  const w = Math.round(W * GROUND_SCALE)
  const h = Math.round(H * GROUND_SCALE)
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  const g = c.getContext('2d')
  if (!g) return null
  g.scale(GROUND_SCALE, GROUND_SCALE)
  g.fillStyle = YEAR_GROUND
  g.fillRect(0, 0, W, H)
  const still = fieldStill('rings', BLUE.ramp, YEAR_GROUND, 120, Math.round((120 * H) / W))
  if (still) {
    softBlur(still, 5)
    // A little past each edge, as the story's blurred field is.
    const over = 48
    g.save()
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    // Toned down over the ground: the brightest bands read too bright on a still card.
    g.globalAlpha = 0.72
    g.drawImage(still, -over, -over, W + over * 2, H + over * 2)
    g.restore()
    still.width = still.height = 0
    // More colour than the story's last slide: soft blue washes through the
    // middle, deep enough that white words still read on them. The owner
    // wanted a card's gradient to show more than the slide's.
    const wash = (hex: string, a: number) =>
      [
        [0, rgba(hex, a)],
        [0.6, rgba(hex, a * 0.4)],
        [1, rgba(hex, 0)],
      ] as Array<[number, string]>
    ellipseGlow(g, W * 1.0, H * 0.42, W * 0.8, H * 0.28, wash(BLUE.ramp[1], 0.38))
    ellipseGlow(g, W * 0.0, H * 0.7, W * 0.7, H * 0.24, wash(BLUE.ramp[1], 0.3))
    ellipseGlow(g, W * 0.35, H * 0.2, W * 0.6, H * 0.14, wash(BLUE.ramp[2], 0.18))
  } else {
    plainPools(g)
  }
  return c
}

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

let ground: HTMLCanvasElement | null = null

/**
 * The card's ground, then grain at the card's own size. Plain, only the
 * ground's colour and the soft pools, with no WebGL, no blur and no grain.
 */
async function paintGround(g: CanvasRenderingContext2D, plain = false) {
  g.fillStyle = YEAR_GROUND
  g.fillRect(0, 0, W, H)
  if (plain) {
    plainPools(g)
    return
  }
  try {
    ground ??= makeGround()
  } catch (e) {
    // A card on the plain ground beats no card.
    console.warn('The card ground could not be drawn', e)
  }
  if (ground) {
    g.save()
    g.imageSmoothingEnabled = true
    g.imageSmoothingQuality = 'high'
    g.drawImage(ground, 0, 0, W, H)
    g.restore()
  }
  const grain = await loadImage(grainTile())
  const pattern = grain && g.createPattern(grain, 'repeat')
  if (pattern) {
    g.save()
    g.globalCompositeOperation = 'overlay'
    g.fillStyle = pattern
    g.fillRect(0, 0, W, H)
    g.restore()
  }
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
 * A card that fails is drawn again on the plain ground. The WebGL field, its
 * blur and the grain are what an iPhone is likeliest to refuse under memory
 * pressure, and a plainer card beats none. If that fails too, the error says
 * why both did, for the share sheet to show the developer.
 */
async function withPlainRetry(draw: (input: CardInput) => Promise<Blob>, input: CardInput): Promise<Blob> {
  try {
    return await draw(input)
  } catch (first) {
    console.warn('[yearPicture] card failed, drawing it on the plain ground', first)
    // The kept ground may be what failed: make it again next time.
    ground = null
    try {
      return await draw({ ...input, plain: true })
    } catch (second) {
      throw new Error(`${reason(first)} / plain: ${reason(second)}`, { cause: second })
    }
  }
}

export const renderYearPicture = oneAtATime((input: CardInput) => drawYearPicture(input))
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
  const head = `My ${r.year} in Spendr`
  const label = kept ? `Kept in ${r.year}` : `Spent in ${r.year}`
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
 * The cards, in the order the last slide shows them. The top categories card
 * only when there are categories to show.
 */
export function yearCards(y: YearWrapped) {
  return [
    { id: 'summary', name: 'Your year', render: renderYearPicture },
    { id: 'personality', name: 'Your money personality', render: renderPersonalityPicture },
    ...(y.recap.categories.length ? [{ id: 'top', name: 'Your top categories', render: renderTopPicture }] : []),
  ]
}
