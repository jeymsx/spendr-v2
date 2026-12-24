import { SEED_MERCHANTS } from '@/features/logging/lib/quickParseSeed'
import { stripInvisible } from '@/shared/lib/nameKey'

/**
 * When two names are one name spelled two ways.
 *
 * Three answers, from sure to likely:
 *
 *   the same letters   "GRAB" and "Grab", "7-Eleven" and "7 Eleven"
 *   a slip of a thumb  "Jolibee" and "Jollibee": a double letter missed, or
 *                      two letters the wrong way round
 *   one letter off     "Spotfy" and "Spotify"
 *
 * and a long list of what is never a typo, because a wrong suggestion costs
 * more trust than a missed one: a short word, a number that differs, a first
 * or last letter (Angela and Angelo, a plural), and a word that is a word
 * itself ("Shipping" is not a bad "Shopping").
 */

/** A name as it is read: no invisible characters, one space between words. */
export const spellingOf = (name: unknown) => stripInvisible(name).replace(/\s+/g, ' ')

export const wordsOf = (name: string): string[] =>
  name
    .normalize('NFC')
    .toLowerCase()
    .match(/[\p{L}\p{M}\p{N}]+/gu) ?? []

/**
 * What names with the same letters share, whatever their capitals, spaces and
 * dashes. The numbers are kept apart, or "Room 1 2" and "Room 12" would meet.
 */
export function lettersOf(name: string): string {
  const words = wordsOf(name)
  if (!words.length) return name.toLowerCase()
  const letters = words.join('')
  const numbers = words.flatMap(w => w.match(/\p{N}+/gu) ?? [])
  return numbers.length ? `${letters}|${numbers.join(',')}` : letters
}

/** Words the app already knows, so one of them is never somebody's bad spelling of another. */
const KNOWN = new Set([
  ...Object.values(SEED_MERCHANTS)
    .flat()
    .flatMap(w => w.split(/[\s-]+/)),
  // Look-alikes that an expense is really called.
  ...'shipping shopping parking packing printer painter charger changer charity clarity'.split(' '),
  ...'carton cartoon marker market course coarse filter filler planner planter desert dessert'.split(' '),
])

const SHORTEST = 6

export type Slip = 'thumb' | 'letter'

/** How one word is a misspelling of another, or null when it is not. Only the inside of a word counts. */
function slipOf(a: string, b: string): Slip | null {
  if (a.length < SHORTEST || b.length < SHORTEST || Math.abs(a.length - b.length) > 1) return null
  if (/\p{N}/u.test(a + b)) return null
  let start = 0
  while (a[start] === b[start]) start++
  let end = 0
  while (end < Math.min(a.length, b.length) - start && a.at(-1 - end) === b.at(-1 - end)) end++
  if (start === 0 || end === 0) return null
  const inA = a.slice(start, a.length - end)
  const inB = b.slice(start, b.length - end)
  // One letter more: of a double, or a letter of its own.
  if (inA.length + inB.length === 1) {
    const long = a.length > b.length ? a : b
    return long[start - 1] === (inA || inB) ? 'thumb' : 'letter'
  }
  if (inA.length === 2 && inB.length === 2 && inA[0] === inB[1] && inA[1] === inB[0]) return 'thumb'
  return inA.length === 1 && inB.length === 1 ? 'letter' : null
}

/**
 * How `rare` misspells `usual`, or null, both as their words. All but one of
 * the words must be the same: "Jolibee Makati" is "Jollibee Makati", and not
 * "Jollibee".
 */
export function misspells(rare: string[], usual: string[]): Slip | null {
  if (rare.length !== usual.length) return null
  let off = -1
  for (let i = 0; i < rare.length; i++) {
    if (rare[i] === usual[i]) continue
    if (off >= 0) return null
    off = i
  }
  if (off < 0 || KNOWN.has(rare[off])) return null
  return slipOf(rare[off], usual[off])
}
