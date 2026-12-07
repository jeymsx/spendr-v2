import { svgUrl } from '@/shared/lib/glass'

import { CONFETTI } from './assets'

import type { RecapPalette, CardTone } from './theme'

/**
 * The pieces every Wrapped picture is drawn with.
 *
 * Each slide can be shared as a picture (pictures.ts), and they are drawn on
 * a canvas by hand rather than by capturing the DOM: a DOM capture depends
 * on the browser's foreignObject support, which is exactly where iOS Safari
 * is least reliable, and a missing font or a half-loaded image comes out as
 * a blank rectangle with no error. A canvas draws what it is told.
 *
 * ── 1080 x 1920, and where things go on it ──
 *
 * A phone screen's shape, which is the shape a story is on Instagram,
 * Facebook, WhatsApp and Messenger. A story's app draws its own things over
 * the top and bottom - the name and progress bar above, the reply box below
 * - so nothing that needs reading goes above SAFE_TOP or below SAFE_BOTTOM:
 * those bands hold only confetti and illustrations.
 */

export const W = 1080
export const H = 1920
/** Side margin. */
export const P = 88
export const INNER = W - P * 2
export const SAFE_TOP = 250
export const SAFE_BOTTOM = 1640

export const font = (weight: number | string, size: number) => `${weight} ${size}px Inter, sans-serif`
/** Every platform's colour emoji, before any text font gets a chance to draw a black-and-white one. */
export const emojiFont = (size: number) =>
  `${size}px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif`

/**
 * An emoji, centred on (x, y) - or starting at x - at full strength.
 *
 * A colour emoji takes no colour from fillStyle, but it does take its alpha:
 * drawn straight after a translucent disc, with that disc's fill still set,
 * every category's emoji came out as faint as the disc under it. So this
 * sets its own, whatever was painted last.
 */
export function drawEmoji(
  g: CanvasRenderingContext2D,
  emoji: string,
  x: number,
  y: number,
  size: number,
  align: CanvasTextAlign = 'center',
) {
  g.save()
  g.font = emojiFont(size)
  g.fillStyle = '#000000'
  g.textAlign = align
  g.textBaseline = 'middle'
  g.fillText(emoji, x, y)
  g.restore()
}

/** A blank picture, ready to draw on. */
export function makeCanvas() {
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const g = canvas.getContext('2d')
  if (!g) throw new Error('Could not draw the image.')
  g.textBaseline = 'alphabetic'
  return { canvas, g }
}

export function toPng(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(b => (b ? resolve(b) : reject(new Error('Could not draw the image.'))), 'image/png')
  })
}

/**
 * Inter is self-hosted and split by script: the peso sign is in its
 * latin-ext file, an accented name may be too, and a file the page has not
 * needed yet is not loaded. So every weight is loaded for exactly the text
 * about to be drawn - drawn before its file arrives, it silently comes out in
 * a fallback font. Settled, not all: offline, a script whose file was never
 * cached cannot load, and a picture in a fallback font beats none.
 */
export function loadFonts(text: string) {
  return Promise.allSettled(['400', '500', '600'].map(w => document.fonts?.load?.(font(w, 40), text)))
}

/** Pictures already decoded, kept for the next drawing. */
const images: Map<string, Promise<HTMLImageElement | null>> = new Map()

/**
 * An image, loaded and decoded - or null if it would not load, which leaves
 * a gap in the picture rather than no picture at all.
 */
export function loadImage(src: string | undefined | null): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null)
  let p = images.get(src)
  if (!p) {
    p = new Promise(resolve => {
      const img = new Image()
      img.decoding = 'async'
      img.onload = () => resolve(img)
      img.onerror = () => {
        images.delete(src)
        resolve(null)
      }
      img.src = src
    })
    images.set(src, p)
  }
  return p
}

/** Glass already flattened, the most recently asked for last. */
const flats: Map<string, Promise<HTMLCanvasElement | null>> = new Map()
const FLATS_KEPT = 24

/**
 * Glass, as pixels a picture can be drawn with.
 *
 * WebKit - so every browser on an iPhone - gets an SVG's filters wrong when
 * the SVG is drawn to a canvas at any size but its own. The frost and the
 * edges come out soft, worked out at the SVG's 128px and stretched, and the
 * drop shadow is cut off in a hard grey box around the picture: what a saved
 * badge looked like. Drawn once at exactly its own size onto a canvas of
 * that size, it is right, and that canvas is plain pixels from then on, to
 * be drawn at any size, turned and shadowed like any other image.
 *
 * So `svg` must be made at `size` - glassSvg and glassBadgeSvg take it. A
 * couple of dozen are kept for the next picture; older ones are let go
 * rather than held, since an iPhone caps what all canvases together may use.
 */
export function loadGlass(svg: string, size: number): Promise<HTMLCanvasElement | null> {
  const key = `${size}|${svg}`
  let p = flats.get(key)
  if (p) flats.delete(key)
  else {
    p = loadImage(svgUrl(svg)).then(img => {
      if (!img) return null
      const flat = document.createElement('canvas')
      flat.width = flat.height = size
      flat.getContext('2d')?.drawImage(img, 0, 0, size, size)
      return flat
    })
  }
  flats.set(key, p)
  while (flats.size > FLATS_KEPT) flats.delete(flats.keys().next().value as string)
  return p
}

/**
 * Text cut to fit `width` with an ellipsis, in the font already set. Cut by
 * character, not by UTF-16 unit, so an emoji in a category name is dropped
 * whole rather than halved into a replacement box.
 */
export function clip(g: CanvasRenderingContext2D, text: string, width: number) {
  if (g.measureText(text).width <= width) return text
  const chars = [...text]
  while (chars.length > 1 && g.measureText(`${chars.join('')}…`).width > width) chars.pop()
  return `${chars.join('').trimEnd()}…`
}

/**
 * Sets the largest size from `max` down to `min` at which `text` fits
 * `width`, and returns what to draw: the text itself, or - when even `min`
 * is too wide - the text cut to fit at `min`.
 */
export function fit(
  g: CanvasRenderingContext2D,
  text: string,
  weight: number | string,
  max: number,
  min: number,
  width: number,
) {
  for (let size = max; size > min; size -= 4) {
    g.font = font(weight, size)
    if (g.measureText(text).width <= width) return text
  }
  g.font = font(weight, min)
  return clip(g, text, width)
}

/**
 * Words laid into lines no wider than `width`, at most `max` of them, the
 * last cut with an ellipsis if the words run on. In the font already set.
 */
export function wrap(g: CanvasRenderingContext2D, text: string, width: number, max: number): string[] {
  const words = String(text).split(/\s+/).filter(Boolean)
  const lines: string[] = []
  let line = ''
  for (let i = 0; i < words.length; i++) {
    const next = line ? `${line} ${words[i]}` : words[i]
    if (g.measureText(next).width <= width || !line) {
      line = next
      continue
    }
    lines.push(line)
    line = words[i]
    if (lines.length === max - 1) {
      line = words.slice(i).join(' ')
      break
    }
  }
  if (line) lines.push(line)
  return lines.slice(0, max).map((l, i, all) => (i === all.length - 1 ? clip(g, l, width) : l))
}

/**
 * A rounded rectangle's path - with `rb`, a different radius for the two
 * corners at its foot.
 */
export function roundRect(
  g: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  rb: number = r,
) {
  const top = Math.min(r, w / 2, h / 2)
  const foot = Math.min(rb, w / 2, h / 2)
  g.beginPath()
  g.moveTo(x + top, y)
  g.arcTo(x + w, y, x + w, y + h, top)
  g.arcTo(x + w, y + h, x, y + h, foot)
  g.arcTo(x, y + h, x, y, foot)
  g.arcTo(x, y, x + w, y, top)
  g.closePath()
}

/**
 * CSS's linear-gradient(<deg>, ...) over a box, as a canvas gradient: the
 * line through the box's centre at that angle, long enough to put the first
 * and last stops exactly on the corners they fall on in the browser.
 */
export function cssLinear(
  g: CanvasRenderingContext2D,
  deg: number,
  x: number,
  y: number,
  w: number,
  h: number,
  stops: Array<[number, string]>,
) {
  const a = (deg * Math.PI) / 180
  const half = (Math.abs(w * Math.sin(a)) + Math.abs(h * Math.cos(a))) / 2
  const dx = Math.sin(a) * half,
    dy = -Math.cos(a) * half
  const grad = g.createLinearGradient(x + w / 2 - dx, y + h / 2 - dy, x + w / 2 + dx, y + h / 2 + dy)
  for (const [at, color] of stops) grad.addColorStop(at, color)
  return grad
}

/**
 * CSS's radial-gradient(rx ry at cx cy, ...), whose ellipse a canvas cannot
 * draw - its radial gradients are circles - so drawn as a circle in a
 * squashed space.
 */
export function ellipseGlow(
  g: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  rx: number,
  ry: number,
  stops: Array<[number, string]>,
) {
  g.save()
  g.translate(cx, cy)
  g.scale(1, ry / rx)
  const grad = g.createRadialGradient(0, 0, 0, 0, 0, rx)
  for (const [at, color] of stops) grad.addColorStop(at, color)
  g.fillStyle = grad
  g.fillRect(-rx, -rx, rx * 2, rx * 2)
  g.restore()
}

/** "#AABBCC" at `alpha`. */
export function rgba(hex: string, alpha: number) {
  const n = parseInt(hex.replace('#', ''), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`
}

/** Draws with a soft shadow under it. */
export function shadowed(g: CanvasRenderingContext2D, paint: () => void, blur = 30, y = 10, alpha = 0.18) {
  g.save()
  g.shadowColor = `rgba(0, 0, 0, ${alpha})`
  g.shadowBlur = blur
  g.shadowOffsetY = y
  paint()
  g.restore()
}

/**
 * An image centred on (cx, cy), turned by `deg`, with a soft drop shadow.
 */
export function drawArt(
  g: CanvasRenderingContext2D,
  img: CanvasImageSource | null,
  cx: number,
  cy: number,
  size: number,
  deg = 0,
) {
  if (!img) return
  g.save()
  g.translate(cx, cy)
  g.rotate((deg * Math.PI) / 180)
  g.shadowColor = 'rgba(0, 0, 0, 0.28)'
  g.shadowBlur = 44
  g.shadowOffsetY = 20
  g.drawImage(img, -size / 2, -size / 2, size, size)
  g.restore()
}

/** A soft pool of light. */
export function glow(g: CanvasRenderingContext2D, x: number, y: number, r: number, color: string, alpha: number) {
  const p = g.createRadialGradient(x, y, 0, x, y, r)
  p.addColorStop(0, rgba(color, alpha))
  p.addColorStop(1, rgba(color, 0))
  g.fillStyle = p
  g.fillRect(x - r, y - r, r * 2, r * 2)
}

/**
 * The card's surface at poster size: the slide's gradient, pools of the
 * accent's light, and its light from above - `.recap-texture`'s recipe less
 * the grain. Noise is the one thing a PNG cannot compress: with it the
 * picture came to over 3MB and took the better part of two seconds to
 * encode, for a texture every app it is posted to smooths away.
 */
export function drawSurface(g: CanvasRenderingContext2D, pal: RecapPalette, tone: CardTone) {
  g.fillStyle = cssLinear(g, 165, 0, 0, W, H, [
    [0, tone.light],
    [1, tone.deep],
  ])
  g.fillRect(0, 0, W, H)

  glow(g, W * 0.86, 470, 640, pal.glow, 0.3)
  glow(g, W * 0.08, H * 0.74, 760, pal.glow, 0.18)

  const light = g.createRadialGradient(W / 2, -H * 0.12, 0, W / 2, -H * 0.12, H * 0.82)
  light.addColorStop(0, 'rgba(255, 255, 255, 0.22)')
  light.addColorStop(0.68, 'rgba(255, 255, 255, 0)')
  g.fillStyle = light
  g.fillRect(0, 0, W, H)
  const shade = g.createLinearGradient(0, H * 0.4, 0, H)
  shade.addColorStop(0, 'rgba(0, 0, 0, 0)')
  shade.addColorStop(1, 'rgba(0, 0, 0, 0.16)')
  g.fillStyle = shade
  g.fillRect(0, 0, W, H)
}

/**
 * A sprinkle of confetti, only where nothing needs reading: the two bands a
 * story's app draws over, and a few pieces down the margins.
 */
export function drawConfetti(g: CanvasRenderingContext2D, rand: () => number, count = 34) {
  /** x, y, width, height of each area */
  const areas: Array<[number, number, number, number]> = [
    [0, 20, W, 210],
    [0, 1670, W, 230],
    [0, 250, 60, 1400],
    [W - 60, 250, 60, 1400],
  ]
  const weights = [0.46, 0.38, 0.08, 0.08]
  for (let i = 0; i < count; i++) {
    let pick = rand(),
      k = 0
    while (k < weights.length - 1 && pick > weights[k]) {
      pick -= weights[k]
      k++
    }
    const [ax, ay, aw, ah] = areas[k]
    const x = ax + rand() * aw,
      y = ay + rand() * ah
    const color = CONFETTI[Math.floor(rand() * CONFETTI.length)]
    const kind = Math.floor(rand() * 4)
    const s = 9 + rand() * 9
    g.save()
    g.translate(x, y)
    g.rotate(rand() * Math.PI * 2)
    g.globalAlpha = 0.95
    g.fillStyle = g.strokeStyle = color
    g.lineWidth = 5
    g.lineCap = 'round'
    if (kind === 0) {
      roundRect(g, -s, -s * 0.4, s * 2, s * 0.8, 3)
      g.fill()
    } else if (kind === 1) {
      g.beginPath()
      g.arc(0, 0, s * 0.55, 0, Math.PI * 2)
      g.fill()
    } else if (kind === 2) {
      g.beginPath()
      g.arc(0, 0, s * 0.8, 0, Math.PI * 2)
      g.stroke()
    } else {
      g.beginPath()
      g.arc(0, 0, s, Math.PI * 1.1, Math.PI * 1.9)
      g.stroke()
    }
    g.restore()
  }
}

/**
 * Sunburst rays behind a centrepiece, where the browser can draw a conic
 * gradient; none where it cannot.
 *
 * Drawn on a layer of their own and faded out there. Faded on the picture
 * itself, the fade took out everything under the rays with them - the
 * card's own colour included - and left a disc of the picture see-through,
 * which every app it was posted to filled with white or black.
 */
export function drawRays(g: CanvasRenderingContext2D, cx: number, cy: number, r: number) {
  const size = Math.ceil(r * 2)
  const layer = document.createElement('canvas')
  layer.width = layer.height = size
  const l = layer.getContext('2d')
  if (!l || typeof l.createConicGradient !== 'function') return
  const rays = l.createConicGradient(0, r, r)
  for (let i = 0; i < 12; i++) {
    const at = i / 12
    rays.addColorStop(at, 'rgba(255, 255, 255, 0.12)')
    rays.addColorStop(at + 0.025, 'rgba(255, 255, 255, 0.12)')
    rays.addColorStop(at + 0.026, 'rgba(255, 255, 255, 0)')
    rays.addColorStop(Math.min(1, at + 1 / 12 - 0.001), 'rgba(255, 255, 255, 0)')
  }
  l.fillStyle = rays
  l.fillRect(0, 0, size, size)
  // Faded out toward their ends, to nothing by the edge: no rim to see.
  const fade = l.createRadialGradient(r, r, r * 0.15, r, r, r)
  fade.addColorStop(0, 'rgba(0, 0, 0, 1)')
  fade.addColorStop(1, 'rgba(0, 0, 0, 0)')
  l.globalCompositeOperation = 'destination-in'
  l.fillStyle = fade
  l.fillRect(0, 0, size, size)
  g.drawImage(layer, cx - r, cy - r)
}

/**
 * The top of every picture: the Spendr mark and its name on the left, and
 * a pill on the right - the year, or the month.
 */
export function drawBrand(g: CanvasRenderingContext2D, pal: RecapPalette, logo: HTMLImageElement | null, pill: string) {
  shadowed(
    g,
    () => {
      g.fillStyle = pal.paper
      roundRect(g, P, 262, 80, 80, 24)
      g.fill()
    },
    24,
    8,
  )
  if (logo) g.drawImage(logo, P + 8, 270, 64, 64)
  g.fillStyle = pal.ink
  g.font = font(600, 46)
  g.fillText('Spendr', P + 104, 318)
  g.font = font(500, 34)
  const text = clip(g, pill, 420)
  const pillW = g.measureText(text).width + 52
  g.fillStyle = 'rgba(0, 0, 0, 0.2)'
  roundRect(g, W - P - pillW, 272, pillW, 60, 30)
  g.fill()
  g.fillStyle = pal.ink
  g.textAlign = 'center'
  g.fillText(text, W - P - pillW / 2, 314)
  g.textAlign = 'left'
}

/**
 * The foot of every picture: "Made with Spendr", centred, with the mark.
 *
 * @param y  the text's baseline
 * @param rim  a hairline around the mark's tile, where the ground is as pale as the tile
 */
export function drawSign(
  g: CanvasRenderingContext2D,
  pal: RecapPalette,
  logo: HTMLImageElement | null,
  y = 1587,
  rim?: string,
) {
  const madeWith = 'Made with Spendr'
  g.font = font(500, 32)
  const signW = g.measureText(madeWith).width
  const x = (W - (48 + 16 + signW)) / 2
  if (logo) {
    g.fillStyle = pal.paper
    roundRect(g, x, y - 35, 48, 48, 14)
    g.fill()
    if (rim) {
      g.lineWidth = 2
      g.strokeStyle = rim
      roundRect(g, x + 1, y - 34, 46, 46, 13)
      g.stroke()
    }
    g.drawImage(logo, x + 5, y - 30, 38, 38)
  }
  g.fillStyle = pal.muted
  g.fillText(madeWith, x + 64, y)
}

/**
 * The paper chip that names a slide - "💸 You spent" - as the slide has it.
 * Returns the chip's right edge.
 *
 * @param y  the chip's top
 * @param img  a glass mark to draw instead of the emoji
 */
export function drawChip(
  g: CanvasRenderingContext2D,
  pal: RecapPalette,
  emoji: string,
  label: string,
  x: number = P,
  y = 392,
  img: CanvasImageSource | null = null,
) {
  g.font = font(600, 38)
  const text = clip(g, label, INNER - 140)
  const w = 104 + g.measureText(text).width + 36
  shadowed(
    g,
    () => {
      g.fillStyle = pal.paper
      roundRect(g, x, y, w, 88, 44)
      g.fill()
    },
    24,
    8,
    0.14,
  )
  if (img) g.drawImage(img, x + 18, y + 12, 64, 64)
  else drawEmoji(g, emoji, x + 30, y + 46, 42, 'left')
  g.fillStyle = pal.deepInk
  g.font = font(600, 38)
  g.fillText(text, x + 92, y + 58)
  return x + w
}

/**
 * A short verdict on a dark wash - "↓ 12% less than July".
 *
 * @param y  the pill's top
 */
export function drawPill(g: CanvasRenderingContext2D, text: string, color: string, x: number, y: number) {
  g.font = font(600, 34)
  const line = clip(g, text, INNER - 64)
  const w = g.measureText(line).width + 64
  g.fillStyle = 'rgba(0, 0, 0, 0.2)'
  roundRect(g, x, y, w, 68, 34)
  g.fill()
  g.fillStyle = color
  g.fillText(line, x + 32, y + 46)
}

/**
 * "Wrapped", on a paper label slapped on at an angle - over the foot of the
 * month's name, as the story's first slide has it.
 *
 * @param x  the label's left edge
 * @param cy  its centre, top to bottom
 * @param size  the word's size
 */
export function drawWrappedMark(g: CanvasRenderingContext2D, pal: RecapPalette, x: number, cy: number, size = 80) {
  g.font = font(600, size)
  const w = g.measureText('Wrapped').width + size * 0.75
  const h = size * 1.5
  g.save()
  g.translate(x + w / 2, cy)
  g.rotate((-4 * Math.PI) / 180)
  g.shadowColor = 'rgba(0, 0, 0, 0.22)'
  g.shadowBlur = 30
  g.shadowOffsetY = 12
  g.fillStyle = pal.paper
  roundRect(g, -w / 2, -h / 2, w, h, size * 0.38)
  g.fill()
  g.shadowColor = 'transparent'
  g.fillStyle = pal.deepInk
  g.textAlign = 'center'
  g.fillText('Wrapped', 0, size * 0.33)
  g.restore()
  g.textAlign = 'left'
}

/**
 * A figure on a paper tile: emoji, what it is, how much.
 *
 * @param img  a glass mark to draw instead of the emoji
 */
export function drawTile(
  g: CanvasRenderingContext2D,
  pal: RecapPalette,
  t: { emoji: string; label: string; value: string; tone?: 'good' | 'soft' },
  x: number,
  y: number,
  w: number,
  h: number,
  img: CanvasImageSource | null = null,
) {
  shadowed(
    g,
    () => {
      g.fillStyle = pal.paper
      roundRect(g, x, y, w, h, 36)
      g.fill()
    },
    30,
    10,
    0.16,
  )
  if (img) g.drawImage(img, x + 16, y + h / 2 - 46, 92, 92)
  else drawEmoji(g, t.emoji, x + 28, y + h / 2 + 3, 60, 'left')
  const tx = x + 118
  const room = w - 118 - 28
  g.fillStyle = pal.paperMuted
  g.font = font(600, 26)
  g.fillText(clip(g, t.label.toUpperCase(), room), tx, y + h / 2 - 12)
  g.fillStyle = t.tone === 'good' ? pal.paperGood : t.tone === 'soft' ? pal.paperSoft : pal.paperInk
  g.fillText(fit(g, t.value, 600, 46, 30, room), tx, y + h / 2 + 38)
}

/**
 * An emoji on a paper disc, at an angle - the story's sticker.
 */
export function drawSticker(
  g: CanvasRenderingContext2D,
  pal: RecapPalette,
  emoji: string,
  cx: number,
  cy: number,
  size: number,
  deg = 0,
) {
  g.save()
  g.translate(cx, cy)
  g.rotate((deg * Math.PI) / 180)
  shadowed(
    g,
    () => {
      g.fillStyle = pal.paper
      g.beginPath()
      g.arc(0, 0, size / 2, 0, Math.PI * 2)
      g.fill()
    },
    26,
    10,
    0.2,
  )
  drawEmoji(g, emoji, 0, size * 0.03, Math.round(size * 0.52))
  g.restore()
}
