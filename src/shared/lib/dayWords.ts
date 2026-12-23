/**
 * A day the way a sentence says it.
 *
 * "Runs short on Sep 29", on the 29th, read as a day still to come; the
 * lists beside it already said Today and Tomorrow. So today and tomorrow
 * are words, and any other day is its date.
 */

const DAY = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
const startOfDay = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate())
const daysFrom = (d: Date, now: Date) => Math.round((startOfDay(d).getTime() - startOfDay(now).getTime()) / 864e5)

/** Inside a sentence: "today", "tomorrow" or "on Sep 29". */
export function onDay(d: Date, now: Date = new Date()) {
  const n = daysFrom(d, now)
  if (n === 0) return 'today'
  if (n === 1) return 'tomorrow'
  return `on ${DAY.format(d)}`
}

/** On its own: "Today", "Tomorrow" or "Sep 29". */
export function dayName(d: Date, now: Date = new Date()) {
  const n = daysFrom(d, now)
  if (n === 0) return 'Today'
  if (n === 1) return 'Tomorrow'
  return DAY.format(d)
}

/** "1 day overdue", "8 days overdue". */
export const overdueBy = (days: number) => `${days} ${days === 1 ? 'day' : 'days'} overdue`

/** The day something is owed, as a list says it. */
export interface DueWords {
  /** "8 days overdue", "Due today", "Due tomorrow" or "Due Dec 28". */
  text: string
  /** Whole days from today; negative once it has passed. */
  days: number
  late: boolean
}

/**
 * When something is owed, the same way on every list that says it.
 *
 * A real date rather than a count of days: "Due in 13 days" is a sum left for
 * the reader, and "1 week" was both Dec 31 and Jan 5. A day already gone is
 * the other way round, since how late it is matters more than which day it was.
 */
export function dueWords(d: Date, now: Date = new Date()): DueWords {
  const days = daysFrom(d, now)
  const text = days < 0 ? overdueBy(-days) : `Due ${days < 2 ? inSentence(dayName(d, now)) : dayName(d, now)}`
  return { text, days, late: days < 0 }
}

/** A line that starts a sentence, carried on inside one: "until payday, Dec 29", "due today". */
export const inSentence = (line: string) => line.charAt(0).toLowerCase() + line.slice(1)
