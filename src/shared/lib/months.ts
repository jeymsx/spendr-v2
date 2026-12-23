import { toDateInput } from './txDate'

/**
 * Months and days as the calendars use them: 'YYYY-MM' and 'YYYY-MM-DD', in
 * local time. They compare as strings, and no time zone can move a day.
 */

export const monthOf = (date: string) => date.slice(0, 7)

const parts = (iso: string) => iso.split('-').map(Number)

/** The month `n` months on from one, back when n is negative. */
export function shiftMonth(ym: string, n: number): string {
  const [y, m] = parts(ym)
  return monthOf(toDateInput(new Date(y, m - 1 + n, 1)))
}

/** "December". */
export function monthWord(ym: string): string {
  const [y, m] = parts(ym)
  return new Date(y, m - 1, 1).toLocaleDateString('en-PH', { month: 'long' })
}

export interface MonthDay {
  date: string
  day: number
  inMonth: boolean
}

/**
 * A month as weeks from Monday, with the days either side that fill the first
 * and last. Five weeks at least, so February is as tall as the rest.
 */
export function monthWeeks(ym: string): MonthDay[][] {
  const [y, m] = parts(ym)
  const lead = (new Date(y, m - 1, 1).getDay() + 6) % 7
  const days = new Date(y, m, 0).getDate()
  const weeks = Math.max(5, Math.ceil((lead + days) / 7))
  return Array.from({ length: weeks }, (_, w) =>
    Array.from({ length: 7 }, (_, i) => {
      const d = new Date(y, m - 1, w * 7 + i - lead + 1)
      return { date: toDateInput(d), day: d.getDate(), inMonth: d.getMonth() === m - 1 }
    }),
  )
}

// ── A stretch of days ────────────────────────────────────────────────────────

/** From one day to another, both counted. '' is an end not picked: open that way. */
export interface DayRange {
  from: string
  to: string
}

/**
 * A press on a day while picking a range: the first is where it starts, the
 * second where it ends, whichever way round they come, and a third starts
 * again.
 */
export function pickRange({ from, to }: DayRange, day: string): DayRange {
  if (!from || to) return { from: day, to: '' }
  return day < from ? { from: day, to: from } : { from, to: day }
}

const dayWord = (iso: string, year: boolean) => {
  const [y, m, d] = parts(iso)
  return new Date(y, m - 1, d).toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    ...(year ? { year: 'numeric' } : {}),
  })
}

/** "Nov 28 to Dec 2", "Dec 24", "From Nov 28", "Until Dec 2"; the year when it is not this one. */
export function rangeWords({ from, to }: DayRange, today: string): string | null {
  const year = [from, to].some(d => d && d.slice(0, 4) !== today.slice(0, 4))
  if (from && to) return from === to ? dayWord(from, year) : `${dayWord(from, year)} to ${dayWord(to, year)}`
  if (from) return `From ${dayWord(from, year)}`
  return to ? `Until ${dayWord(to, year)}` : null
}

/** How many days a range covers, both ends counted; 0 while one is open. */
export function rangeDays({ from, to }: DayRange): number {
  if (!from || !to) return 0
  const at = (iso: string) => {
    const [y, m, d] = parts(iso)
    return Date.UTC(y, m - 1, d)
  }
  return Math.round((at(to) - at(from)) / 864e5) + 1
}
