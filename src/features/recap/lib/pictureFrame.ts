import { glassForEmoji } from './assets'
import {
  INNER,
  P,
  clip,
  drawBrand,
  drawChip,
  drawEmoji,
  drawSign,
  drawSurface,
  fit,
  font,
  roundRect,
  wrap,
} from './canvasKit'

import type { Recap } from './recap'
import type { RecapPalette, CardTone } from './theme'

export interface Picture {
  recap: Recap
  currency: string
  pal: RecapPalette
  tone: CardTone
  name?: string
  hide: boolean
  logo: HTMLImageElement | null
  art: Record<string, CanvasImageSource | null>
  badges: Array<CanvasImageSource | null>
  /** glass marks for chips and tiles, by picture name */
  marks: Record<string, CanvasImageSource | null>
  rand: () => number
  /** an exact amount, or its mask */
  money: (v: number) => string
  /** "August" */
  month: string
  year: number
  /** the summary's look: one of SUMMARY_LOOKS */
  look: string
}

/** Where a slide's headline sits, and the line under it. */
const HEAD_Y = 640
const LINE_Y = 704
/** Where each picture's drawing starts and must end. */
export const ART_TOP = 790
export const ART_BOTTOM = 1510

// ── The frame every slide's picture shares ───────────────────────────────

export function frame(g: CanvasRenderingContext2D, c: Picture, emoji: string, label: string) {
  drawSurface(g, c.pal, c.tone)
  drawBrand(g, c.pal, c.logo, `${c.month} ${c.year}`)
  drawChip(g, c.pal, emoji, label, undefined, undefined, markOf(c, emoji))
  drawSign(g, c.pal, c.logo)
}

/** The glass mark for an emoji or a named picture, if one is loaded. */
export function markOf(c: Picture, emoji: string | undefined, art?: string) {
  // The drawing asked for wins when it was loaded; otherwise the emoji's own glass.
  const asked = art ? c.marks[art] : undefined
  if (asked) return asked
  const name = glassForEmoji(emoji)
  return name ? (c.marks[name] ?? null) : null
}

/**
 * The headline: a figure or a name, as big as fits one line.
 */
export function headline(
  g: CanvasRenderingContext2D,
  c: Picture,
  text: string,
  { color, max = 150, min = 84, y = HEAD_Y }: { color?: string; max?: number; min?: number; y?: number } = {},
) {
  const t = fit(g, text, 600, max, min, INNER)
  g.fillStyle = color ?? c.pal.ink
  g.fillText(t, P, y)
}

/**
 * A name as the headline - a place, a thing bought - where a figure would
 * be: one line as large as fits, or two smaller ones before it is cut. The
 * last line sits where a figure's would.
 */
export function nameHeadline(g: CanvasRenderingContext2D, c: Picture, text: string) {
  g.fillStyle = c.pal.ink
  for (let size = 110; size >= 92; size -= 6) {
    g.font = font(600, size)
    if (g.measureText(text).width <= INNER) {
      g.fillText(text, P, HEAD_Y)
      return
    }
  }
  g.font = font(600, 80)
  const lines = wrap(g, text, INNER, 2)
  lines.forEach((l, i) => g.fillText(l, P, HEAD_Y - (lines.length - 1 - i) * 86))
}

export function subline(g: CanvasRenderingContext2D, c: Picture, text: string, y: number = LINE_Y, color?: string) {
  g.font = font(500, 40)
  g.fillStyle = color ?? c.pal.muted
  g.fillText(clip(g, text, INNER), P, y)
}

/**
 * A row's emoji on its tile, as the slide has it: paper for the row picked
 * out, a wash of white for the rest.
 */
export function rowTile(
  g: CanvasRenderingContext2D,
  c: Picture,
  emoji: string,
  cx: number,
  cy: number,
  on = false,
  d = 92,
) {
  g.fillStyle = on ? c.pal.paper : c.pal.track
  roundRect(g, cx - d / 2, cy - d / 2, d, d, d * 0.4)
  g.fill()
  drawEmoji(g, emoji, cx, cy + 2, Math.round(d * 0.5))
}

/** A bar and its fill. */
export function bar(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  share: number,
  color: string,
  h = 16,
) {
  g.fillStyle = 'rgba(255, 255, 255, 0.18)'
  roundRect(g, x, y, w, h, h / 2)
  g.fill()
  if (share <= 0) return
  g.fillStyle = color
  roundRect(g, x, y, Math.max(h, w * Math.min(1, share)), h, h / 2)
  g.fill()
}

/** The arrow and colour of a comparison with last month. */
export function comparisonColor(r: Recap, pal: RecapPalette) {
  const d = r.spentChange?.direction
  if (r.firstMonth || r.prev.partial || !d || d === 'same') return pal.ink
  return d === 'less' ? pal.good : pal.soft
}
