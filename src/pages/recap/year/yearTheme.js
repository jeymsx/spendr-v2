/**
 * The yearly Wrapped's colours.
 *
 * ── Not the accent ──
 *
 * The monthly Wrapped is drawn in the accent you chose (../theme.js), which
 * is right for something that comes every month. A whole year drawn in one
 * colour read as one long blue screen, so the year gives each slide a colour
 * of its own, the way a year-in-review does: tangerine, rose, teal, violet,
 * gold, coral, green, sky, plum, a sunset for the personality, graphite for
 * the plan that turns to the new year.
 *
 * ── Calm, and readable ──
 *
 * Each is one soft two-tone gradient: a lighter wash from the top left and a
 * deeper one from the bottom right over a base. Nothing else: no rays, no
 * pattern, nothing behind the words but colour. Every base clears 4.5:1
 * against white, the slides' only text colour (yearTheme.test.js), so small
 * text is as readable as the big numbers.
 *
 * @typedef {object} YearTone
 * @property {string} base   the colour under everything, and what white text is checked against
 * @property {string} light  the wash from the top left
 * @property {string} deep   the wash from the bottom right
 * @property {string} art    the glass illustrations' hue on this slide
 * @property {string} ink    text on a white button on this slide
 */

/** @type {Record<string, YearTone>} */
export const YEAR_TONES = {
  intro:       { base: '#C2410C', light: '#EA7A3C', deep: '#9A2D07', art: '#FFB020', ink: '#9A2D07' },
  spent:       { base: '#BE185D', light: '#E0457A', deep: '#831843', art: '#FFC233', ink: '#9D174D' },
  months:      { base: '#0F766E', light: '#21A08F', deep: '#134E4A', art: '#FF5C8A', ink: '#115E59' },
  categories:  { base: '#6D28D9', light: '#8B5CF6', deep: '#4C1D95', art: '#A78BFA', ink: '#5B21B6' },
  biggest:     { base: '#A16207', light: '#C98A12', deep: '#713F12', art: '#8B5CF6', ink: '#854D0E' },
  days:        { base: '#B91C1C', light: '#DD5137', deep: '#7F1D1D', art: '#FF8A3D', ink: '#991B1B' },
  budgets:     { base: '#15803D', light: '#25A456', deep: '#14532D', art: '#0E9F7A', ink: '#166534' },
  networth:    { base: '#0369A1', light: '#1C8CCB', deep: '#0C4A6E', art: '#FF5A1F', ink: '#075985' },
  badges:      { base: '#86198F', light: '#A63AB3', deep: '#581C87', art: '#F5B400', ink: '#701A75' },
  personality: { base: '#BE123C', light: '#E8603A', deep: '#5B21B6', art: '#FF6B6B', ink: '#9F1239' },
  plan:        { base: '#171B26', light: '#3D4560', deep: '#3A2A55', art: '#7C5CFF', ink: '#171B26' },
  summary:     { base: '#C2410C', light: '#EA7A3C', deep: '#9D174D', art: '#FFB020', ink: '#9A2D07' },
}

/** "#AABBCC" as rgba(), for a wash that fades to nothing in its own colour. @param {string} hex @param {number} a */
function fade(hex, a) {
  const n = parseInt(hex.slice(1), 16)
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${a})`
}

/** The slide's background, as CSS. @param {YearTone} t */
export function yearBackground(t) {
  return `radial-gradient(90% 60% at 12% 0%, ${t.light} 0%, ${fade(t.light, 0)} 70%), ` +
    `radial-gradient(90% 70% at 100% 100%, ${t.deep} 0%, ${fade(t.deep, 0)} 72%), ${t.base}`
}

/** Behind the story on a wide screen: the app's night, so every slide's colour stands on its own. */
export const YEAR_BACKDROP = '#0b0f14'

/** A slide's tone, the summary's for anything unknown. @param {string} id */
export const toneOf = (id) => YEAR_TONES[id] ?? YEAR_TONES.summary
