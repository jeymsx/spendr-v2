/**
 * The yearly Wrapped's colours, and what each slide stands on.
 *
 * ── One dark ground, one colour a slide ──
 *
 * Every slide stands on the same near-black ground. Each takes one key
 * colour from its chapter, and every word on the slide is set in it: the
 * headline, the figures and the lines under them. White is kept for the
 * story's own controls, the hint and the one picked-out row of a list.
 * Every key clears 4.5:1 on the ground (yearTheme.test.ts).
 *
 * Behind the words, a moving field of heat (YearField.tsx, fieldGl.ts) in
 * one of five shapes, coloured through the chapter's eight-step ramp. The
 * ramp runs away from the key on purpose, so a lilac slide glows gold at its
 * hottest. The middle stays ground, because that is where the words are.
 *
 * ── Chapters ──
 *
 * The story runs in chapters, each opened by a short line on its own slide:
 * the money (coral), the habits (lime), who you were (lilac), and Spendr's
 * own blue for the opening, the line about the year, the plan and the close.
 * No shape is used on three slides in a row.
 */

export type FieldKind = 'arcs' | 'rings' | 'blobs' | 'fan' | 'portal' | 'stage'

export interface YearTone {
  /** the ground under everything, and what text is checked against */
  base: string
  /** the slide's key colour: every word on it */
  tint: string
  /** the same, by its proper name */
  key: string
  /** the field's eight colours, coolest to hottest */
  ramp: string[]
  /** the field's shape on this slide */
  field: FieldKind
  /** the ramp's top glow, for a still picture of the slide */
  light: string
  /** and its bottom glow */
  deep: string
  /** the glass illustrations' hue on this slide */
  art: string
  /** text on the key colour or on white */
  ink: string
  /** how long the slide stays before moving on; 0 waits */
  ms: number
}

/** The ground: one near-black for every slide. */
export const YEAR_GROUND = '#1C1C1C'
/**
 * The last slide's rings, held still, as one picture: the ground of the cards
 * to share (yearPicture.ts, which says how it was made) and of the pop-up that
 * says the year is ready (YearReadyModal.tsx).
 */
export const YEAR_GROUND_IMAGE = '/wrapped/year-card-ground.webp'
/** White: the story's controls, the hint, a list's picked-out row. Never a headline. */
export const YEAR_TEXT = '#FFFFFF'

/**
 * A chapter's colours: its key, the glass hue, and the field's ramp.
 *
 * Lilac, coral and lime are the three keys and ramps of the Spotify Wrapped
 * study this look follows; blue is Spendr's own, built the same way: a dark
 * of the hue, the hue, then away through teal and green to a pale and gold.
 */
export const YEAR_THEMES = {
  lilac: {
    key: '#968EF1',
    art: '#8B7CF6',
    ramp: ['#2B234B', '#5138C7', '#6A82DF', '#6BA584', '#568320', '#6F9B41', '#BDEFE8', '#E3C976'],
  },
  coral: {
    key: '#EB7D81',
    art: '#FF6F61',
    ramp: ['#4F262A', '#A03936', '#B76038', '#849B3D', '#3AD457', '#2EAF9B', '#4891EE', '#A9FFFA'],
  },
  lime: {
    key: '#C9F56C',
    art: '#8BC34A',
    ramp: ['#2C4423', '#4E792A', '#856A3D', '#C34D5F', '#A85597', '#7E69F0', '#A1BCF8', '#B5E4FB'],
  },
  blue: {
    key: '#8DB8FF',
    art: '#3B82F6',
    ramp: ['#1B2A4A', '#2C55C9', '#3D8BE6', '#3FB6C9', '#4FC98F', '#9BD86A', '#CDEFFF', '#F2D98A'],
  },
}

/**
 * Every slide the story can show: its chapter, its field, and its reading
 * time. A slide with a count waits for the count before its time starts
 * (useCountUp.ts); the last slide waits for you.
 */
export const YEAR_SLIDES: Record<string, { theme: keyof typeof YEAR_THEMES; field: FieldKind; ms: number }> = {
  intro: { theme: 'blue', field: 'arcs', ms: 5000 },
  money: { theme: 'coral', field: 'arcs', ms: 3200 },
  spent: { theme: 'coral', field: 'rings', ms: 6500 },
  months: { theme: 'coral', field: 'blobs', ms: 7000 },
  categories: { theme: 'coral', field: 'fan', ms: 8500 },
  biggest: { theme: 'coral', field: 'rings', ms: 6500 },
  habits: { theme: 'lime', field: 'arcs', ms: 3200 },
  days: { theme: 'lime', field: 'rings', ms: 7500 },
  budgets: { theme: 'lime', field: 'blobs', ms: 7000 },
  networth: { theme: 'lime', field: 'rings', ms: 7500 },
  badges: { theme: 'lime', field: 'fan', ms: 6500 },
  you: { theme: 'lilac', field: 'arcs', ms: 3500 },
  personality: { theme: 'lilac', field: 'portal', ms: 8000 },
  line: { theme: 'blue', field: 'rings', ms: 6000 },
  plan: { theme: 'blue', field: 'blobs', ms: 6000 },
  outro: { theme: 'blue', field: 'arcs', ms: 3500 },
  cards: { theme: 'blue', field: 'stage', ms: 0 },
}

/** A slide's tone, the last slide's for anything unknown. */
export function toneOf(id: string): YearTone {
  const s = YEAR_SLIDES[id] ?? YEAR_SLIDES.cards
  const t = YEAR_THEMES[s.theme]
  return {
    base: YEAR_GROUND,
    tint: t.key,
    key: t.key,
    ramp: t.ramp,
    field: s.field,
    light: t.ramp[1],
    deep: t.ramp[3],
    art: t.art,
    ink: YEAR_GROUND,
    ms: s.ms,
  }
}

/** Every slide's tone, by id: Home's card and Insights' tile take the intro's. */
export const YEAR_TONES = Object.fromEntries(Object.keys(YEAR_SLIDES).map(id => [id, toneOf(id)]))

/** "#AABBCC" as rgba(). */
export function fade(hex: string, a: number) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/**
 * A slide's background as still CSS: the ground with its ramp glowing in
 * from the top and the bottom. Home's card and Insights' tile use it, and
 * the story falls back to it where WebGL is missing (YearGlow.tsx).
 */
export function yearBackground(t: YearTone) {
  return (
    `radial-gradient(80% 26% at 50% 0%, ${fade(t.light, 0.9)} 0%, ${fade(t.light, 0)} 100%), ` +
    `radial-gradient(80% 26% at 50% 100%, ${fade(t.deep, 0.9)} 0%, ${fade(t.deep, 0)} 100%), ${t.base}`
  )
}

/** Behind the story on a wide screen. */
export const YEAR_BACKDROP = '#0B0B0B'
