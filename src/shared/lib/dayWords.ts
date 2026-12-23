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

/** A line that starts a sentence, carried on inside one: "until payday, Dec 29", "due today". */
export const inSentence = (line: string) => line.charAt(0).toLowerCase() + line.slice(1)
