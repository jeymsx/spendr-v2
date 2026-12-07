import { fmt, fmtCompact } from '@/shared/lib/money/money'

/**
 * How a note says money, dates and counts. Whole figures and plain words:
 * "₱936", "in 8 days", "on Monday" - a note is read, not audited, and the
 * centavos are on every other screen.
 */

const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'long' })
const SHORT = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
const WEEKDAY = new Intl.DateTimeFormat('en-PH', { weekday: 'long' })

/** A finite number, or the fallback: a note cannot print NaN. */
export const num = (x: unknown, d = 0): number => (typeof x === 'number' && Number.isFinite(x) ? x : d)

export const startOfDay = (d: Date): Date => new Date(d.getFullYear(), d.getMonth(), d.getDate())

/** Whole days from one date to another, negative when the second is earlier. */
export const daysBetween = (from: Date, to: Date): number =>
  Math.round((startOfDay(to).getTime() - startOfDay(from).getTime()) / 864e5)

/** 2026-10-07, in the reader's own day. */
export const isoOf = (d: Date): string =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** "October". */
export const monthName = (d: Date): string => MONTH.format(d)
/** "Oct 15". */
export const shortDate = (d: Date): string => SHORT.format(d)
/** "Wednesday". */
export const weekdayName = (d: Date): string => WEEKDAY.format(d)

/**
 * A whole amount, with its sign left to the sentence: "₱1,200". Always a
 * magnitude, so "past the budget by ₱500" never reads "by -₱500".
 */
export function money(n: number, cur?: string): string {
  const v = Math.round(Math.abs(num(n)))
  return fmt(v, cur || undefined).replace(/[.,]0+$/, '')
}

/** A short amount for a list of piles: "₱47.6K", "₱2M", "₱1T". */
export function moneyK(n: number, cur?: string): string {
  // Every tier compactAmount writes (shared/lib/money/currency.ts), T included.
  return fmtCompact(Math.abs(num(n)), cur || undefined).replace(/\.0(?=[KMBT])/, '')
}

/** A share, whole: "48%". */
export const pct = (n: number): string => `${Math.round(num(n))}%`

/** "1 day", "8 days". */
export const count = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/**
 * A day inside a sentence: "today", "tomorrow", "on Monday" for the week
 * ahead, "on Oct 15" beyond it, "on Oct 2" for a day already gone.
 */
export function onDay(d: Date, now: Date): string {
  const n = daysBetween(now, d)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  if (n >= 2 && n <= 6) return `on ${weekdayName(d)}`
  return `on ${shortDate(d)}`
}

/** A pay or a bill's name as a sentence wants it: "Salary" becomes "salary", "Globe Postpaid" stays. */
export const soft = (name: string): string => (/^[A-Z][a-z]+$/.test(name) ? name.toLowerCase() : name)

/** Plain list of strings: "a, b and c". */
export function words(items: string[]): string {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

// ── A day's worth of variety ───────────────────────────────────────────────────

/** A 32-bit hash of a string, FNV-1a. */
export function hash32(str: string): number {
  let h = 0x811c9dc5
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i)
    h = Math.imul(h, 0x01000193)
  }
  return h >>> 0
}

/** A number in [0, 1) that is the same for the same key, every time. */
export const rand01 = (key: string): number => hash32(key) / 4294967296

/**
 * One of the choices, the same one for the same key. The key is the day and
 * the sentence, so a note reads one way all day and another tomorrow, and a
 * tap never reshuffles it.
 */
export function choose<T>(key: string, choices: readonly T[]): T {
  return choices[Math.floor(rand01(key) * choices.length) % choices.length]
}
