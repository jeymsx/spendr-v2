// ── Colour ──────────────────────────────────────────────────────────────────

const HEX = /^#[0-9a-f]{6}$/i

/** h 0-360, s and l 0-1. */
export function hexToHsl(hex: string): [number, number, number] {
  const n = parseInt((HEX.test(hex) ? hex : '#2F6BFF').slice(1), 16)
  const r = ((n >> 16) & 255) / 255,
    g = ((n >> 8) & 255) / 255,
    b = (n & 255) / 255
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b)
  const l = (max + min) / 2
  if (max === min) return [0, 0, l]
  const d = max - min
  const s = l > 0.5 ? d / (2 - max - min) : d / (max + min)
  const h = max === r ? (g - b) / d + (g < b ? 6 : 0) : max === g ? (b - r) / d + 2 : (r - g) / d + 4
  return [h * 60, s, l]
}

function hsl(h: number, s: number, l: number) {
  return `hsl(${Math.round(h)} ${Math.round(s * 100)}% ${Math.round(l * 100)}%)`
}

/** Relative luminance of an HSL colour, as WCAG defines it. */
function luminance(h: number, s: number, l: number) {
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const channel = (n: number) => {
    const c = l - a * Math.max(-1, Math.min(k(n) - 3, 9 - k(n), 1))
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }
  return 0.2126 * channel(0) + 0.7152 * channel(8) + 0.0722 * channel(4)
}

/**
 * The hue at the lightest lightness, from `l` down, that white words on it
 * clear 4.5:1 - with a margin, because hsl() rounds to whole percents. Blues
 * are there already at the deeper tone; limes and teals need it much darker.
 */
function inkGround(h: number, s: number, l: number) {
  let x = l
  while (x > 0.06 && 1.05 / (luminance(h, s, x) + 0.05) < 4.7) x -= 0.01
  return hsl(h, s, x)
}

export interface GlassPalette {
  /** The solid's shadowed end, and the ink of a glyph on glass. */
  deep: string
  /** A solid's thickness. */
  deeper: string
  /** The solid's lit end. */
  mid: string
  /** A pane's thickness. */
  light: string
  /** The frost's tint. */
  pale: string
  /** A ground for white words: a level's chip. */
  ink: string
}

/**
 * The five tones of one hue. Saturation is held in a band so a muted accent
 * still reads as coloured glass - unless it is nearly grey to begin with,
 * which is how the locked state and the slate tones stay grey.
 *
 * `lift` raises the whole ramp, for glass that sits on a surface of its own
 * hue - the recap's cards are the accent, and accent glass drawn at its
 * usual depth would sink into them. Lifted, the solids read a step lighter
 * than the card and the frost stays bright. `lift` runs 0 to about 0.2.
 */
export function glassPalette(hex: string, lift = 0): GlassPalette {
  const [h, s0] = hexToHsl(hex)
  const s = s0 < 0.2 ? s0 : Math.min(0.96, Math.max(0.6, s0))
  /* Yellows are light at every saturation: a deep yellow at 44% is mustard,
     so the whole ramp sits a little lower for them to still read as gold. */
  const warm = h >= 38 && h <= 70 ? -0.06 : 0
  return {
    deep: hsl(h, s, 0.46 + warm + lift),
    deeper: hsl(h, s, 0.34 + warm + lift),
    mid: hsl(h, Math.min(1, s + 0.04), Math.min(0.86, 0.64 + warm + lift * 0.8)),
    light: hsl(h, s * 0.95, Math.min(0.9, 0.8 + lift * 0.4)),
    pale: hsl(h, s * 0.9, 0.94),
    ink: inkGround(h, s, 0.34 + warm + lift),
  }
}

/** The grey a locked picture is drawn in. */
export const LOCKED_HUE = '#8A94A6'

/* Its ramp. Kept at the plain depth: lifted, an opaque grey read as a silver
   medal - something won - rather than something not yet reached. */
export const LOCKED_PALETTE = glassPalette(LOCKED_HUE)

/** The glass the reference set is made of: a clear royal blue. */
export const GLASS_BLUE = '#2F6BFF'
