/** Matching a quick entry to names, allowing for typos, and reading its date. Part of features/logging/lib/quickParse.ts. */

import { dayKey, readDays } from './dates'
import { isNoise, norm } from './text'

/** A word that was a near miss for something known (nearestMiss). */
export interface NearMiss {
  key: string
  token: string
  word: string
  distance: number
}

/** Longest-first, so "sm supermarket" wins over "sm store" on the same text. */
export function matchName(text: string, names: string[]): string | null {
  const hay = norm(text)
  if (!hay) return null
  const sorted = [...names].sort((a, b) => norm(b).length - norm(a).length)
  for (const name of sorted) {
    const n = norm(name)
    if (!n) continue
    if (hay === n || new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(\\s|$)`).test(hay)) {
      return name
    }
  }
  return null
}

/**
 * Levenshtein distance, abandoned as soon as it cannot come in under `max`.
 *
 * The early exit is not premature optimisation: this runs against every
 * learned key on every keystroke, and a nine-month ledger can carry a few
 * thousand of them.
 */
export function withinEdits(a: string, b: string, max: number) {
  if (a === b) return true
  if (Math.abs(a.length - b.length) > max) return false
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const row = [i]
    let best = i
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1
      row[j] = Math.min(prev[j] + 1, row[j - 1] + 1, prev[j - 1] + cost)
      if (row[j] < best) best = row[j]
    }
    if (best > max) return false
    prev = row
  }
  return prev[b.length] <= max
}

/**
 * How many edits a word of this length may be off by.
 *
 * Zero under five characters, deliberately. At four characters one edit
 * reaches half the vocabulary - "cash"/"gash", "food"/"ford" - and a wrong
 * confident answer is worse than no answer. Long words earn a second edit
 * because "supermrket" and "jollibbee" are the shape real typing takes.
 */
function editBudget(word: string): number {
  if (word.length >= 8) return 2
  if (word.length >= 5) return 1
  return 0
}

/**
 * The nearest miss between a word you typed and something known.
 *
 * `pairs` is [token, key]: the token is what gets compared, the key is what
 * the answer is looked up under. For a single-word key the two are the same;
 * for "sm supermarket" the token "supermarket" stands for the whole phrase.
 *
 * Only ever compares single tokens. Fuzzy-matching a whole phrase against one
 * word would let a big enough edit budget connect almost anything.
 *
 * Distance 0 is a legitimate result, not a bug: "supermarket" typed exactly is
 * the same claim as "supermrket" typed badly, and both stand for the phrase
 * "sm supermarket". An earlier version started at distance 1, which let an
 * exact hit through anyway - withinEdits returns early on equality - but
 * reported it as a typo, so the preview told the user they had misspelled a
 * word they had spelled correctly. The caller reads `distance` to say which
 * happened.
 *
 * The token length floor in editBudget is what keeps this safe. It is why the
 * measured junk - "with", "run", "team" - cannot be reached here at all.
 */
export function nearestMiss(text: string, pairs: Array<[string, string]>): NearMiss | null {
  const words = norm(text)
    .split(' ')
    .filter(w => !isNoise(w))
  let best: NearMiss | null = null
  for (const w of words) {
    const budget = editBudget(w)
    if (!budget) continue
    for (const [token, key] of pairs) {
      if (token.includes(' ')) continue
      if (Math.abs(token.length - w.length) > budget) continue
      for (let d = 0; d <= budget; d++) {
        if (!withinEdits(w, token, d)) continue
        if (!best || d < best.distance) best = { key, token, word: w, distance: d }
        break
      }
    }
  }
  return best
}

/** Today and the day before, as people write them. */
const YESTERDAY = /\b(yesterday|kahapon|last night|kagabi)\b/
const TODAY = /\b(today|ngayon|kanina|tonight|this morning)\b/

/** "yesterday", "today", a day written out, or nothing. Deliberately small - see the note. */
export function readDate(text: string, today: Date): { date: string; word: string | null } {
  const hay = norm(text)
  const base = new Date(today)
  base.setHours(0, 0, 0, 0)

  const before = YESTERDAY.exec(hay)
  if (before) {
    const d = new Date(base)
    d.setDate(d.getDate() - 1)
    return { date: dayKey(d), word: before[1] }
  }
  const now = TODAY.exec(hay)
  if (now) return { date: dayKey(base), word: now[1] }
  // "dec 17", "12/17": the last one there was.
  const written = readDays(text, base)
  if (written) return { date: written.days[0], word: norm(written.raw) }
  // Weekday names are deliberately NOT handled. "last friday" and "friday"
  // mean different things, the ambiguity is genuine, and getting it wrong puts
  // a transaction on a date you did not choose - which is worse than making
  // you tap the date field.
  return { date: dayKey(base), word: null }
}
