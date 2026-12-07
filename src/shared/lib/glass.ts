/**
 * Glass: the app's 3D illustrations, drawn as frosted glass over solid colour.
 *
 * Every picture here is layers of two materials, stacked with a little depth:
 *
 *   solid   a shape in a gradient of one hue, with a thickness showing along
 *           its lower right edge and a lit rim along its upper left;
 *   glass   a frosted pane. What sits behind it shows through, blurred - each
 *           solid layer drawn before a pane is drawn again inside the pane's
 *           outline through a blur - then a frost of white over that, a bright
 *           rim, and a thin edge of thickness.
 *
 * The blur is what makes it glass rather than a pale shape: the colour behind
 * a pane bleeds through it softly, exactly where they overlap.
 *
 * ── Strings, not components ──
 *
 * Each picture is built as an SVG string, which is one source for three uses:
 * inline in the page when it animates (its layers carry classes that
 * index.css moves), as an <img> when it does not (the browser draws it once
 * and caches the pixels - a grid of thirty is thirty bitmaps, not thirty live
 * filter graphs), and drawn onto a canvas for a picture to share, which
 * cannot use the page's DOM at all. Nothing in a string is user text, so
 * nothing here needs escaping beyond the colours, which are checked.
 *
 * ── One hue ──
 *
 * A picture takes one colour and derives the rest - deep, mid, light, pale -
 * so the same drawing is the accent on the recap, a badge's own tone in the
 * collection, and grey while it is locked.
 */

import { FEATURE_PICTURES } from './glassDrawing/featurePictures'
import { circ, rpoly, ring, rr } from './glassDrawing/geometry'
import { G, S, X, Y, type Layer } from './glassDrawing/layers'
import { GLASS_BLUE, glassPalette, LOCKED_PALETTE } from './glassDrawing/palette'
import { PICTURES as THING_PICTURES } from './glassDrawing/pictures'
import { render } from './glassDrawing/render'

export { GLASS_BLUE, glassPalette, hexToHsl, LOCKED_HUE, type GlassPalette } from './glassDrawing/palette'
export { circ, ell, ring, rpoly, rr } from './glassDrawing/geometry'
export { GLYPHS } from './glassDrawing/glyphs'

// Every picture, by name: the things first, then the features, the order GLASS_NAMES lists them in.
const PICTURES: Record<string, () => Layer[]> = { ...THING_PICTURES, ...FEATURE_PICTURES }

/** Every picture there is, by name. */
export const GLASS_NAMES = Object.keys(PICTURES)

/**
 * A picture, as SVG markup. `name` is one of GLASS_NAMES; an unknown one
 * draws the sparkles.
 */
export interface GlassSvgOptions {
  hue?: string | null
  id?: string
  locked?: boolean
  shadow?: boolean
  lift?: number
  size?: number
}

export function glassSvg(name: string, o: GlassSvgOptions = {}) {
  const make = PICTURES[name] ?? PICTURES.sparkles
  const pal = o.locked ? LOCKED_PALETTE : glassPalette(o.hue ?? GLASS_BLUE, o.lift ?? 0)
  return render(make(), pal, o.id ?? 'g', { shadow: o.shadow, locked: o.locked, size: o.size })
}

// ── Medallions: the achievements' own shapes ──────────────────────────────────

const HEX_OUTER = rpoly(ring(64, 64, 46, 6, undefined, -90), 10)
const SHIELD_BADGE = rpoly(
  [
    [64, 16],
    [104, 30],
    [104, 62],
    [64, 112],
    [24, 62],
    [24, 30],
  ],
  12,
)

/**
 * An achievement, as a glass medallion: a solid shape of its tone set back and
 * turned a little, a frosted one in front, and its mark pressed into that.
 *
 *   hex     a badge
 *   circle  a milestone, with its level on a chip at the foot
 *   shield  a challenge
 */
export interface GlassBadgeOptions {
  glyph: string
  hue: string
  shape?: 'hex' | 'circle' | 'shield'
  level?: string | number | null
  locked?: boolean
  id?: string
  shadow?: boolean
  size?: number
}

export function glassBadgeSvg(o: GlassBadgeOptions) {
  const shape = o.shape ?? 'hex'
  const pal = o.locked ? LOCKED_PALETTE : glassPalette(o.hue)
  const d = shape === 'circle' ? circ(64, 62, 42) : shape === 'shield' ? SHIELD_BADGE : HEX_OUTER
  const layers: Layer[] = [
    S(d, { t: 'rotate(-10 64 64) translate(-5 -4)' }),
    G(d, { t: 'translate(4 3)' }),
    Y(o.glyph, { x: 68, y: shape === 'circle' ? 62 : 66, s: 1.75, w: 1.9 }),
  ]
  /* The level on a chip at the foot: white on the palette's ink ground, which
     is dark enough for it in every hue - on the solid's own gradient a lime or
     a teal left the number under 2:1. A light line along its top keeps it
     part of the glass. */
  if (shape === 'circle' && o.level != null && o.level !== '') {
    const text = String(o.level)
    const w = Math.max(30, 12 + text.length * 11)
    const x = 68 - w / 2
    layers.push(
      X(
        `<path d="${rr(x, 96, w, 22, 11)}" fill="${pal.ink}"/><path d="${rr(x + 3, 97.2, w - 6, 8, 4)}" fill="#fff" opacity="0.16"/>`,
      ),
    )
    layers.push(
      X(
        `<text x="68" y="112" text-anchor="middle" font-family="Inter, -apple-system, 'Segoe UI', Roboto, sans-serif" font-size="15" font-weight="700" fill="#fff">${text.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c] ?? c)}</text>`,
      ),
    )
  }
  return render(layers, pal, o.id ?? 'b', { shadow: o.shadow, locked: o.locked, size: o.size })
}

/** An SVG string as a URL an <img> or a canvas can load. */
export function svgUrl(svg: string) {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`
}
