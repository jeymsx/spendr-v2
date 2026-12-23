import { dayName, overdueBy } from '@/shared/lib/dayWords'
import { toDateInput } from '@/shared/lib/txDate'

/** Income that arrives on a schedule, rather than a bill. */
export const isIncomeRecurring = (rec: { type?: string | null } | null | undefined) => rec?.type === 'inflow'

/** Money moved between your own accounts on a schedule. */
export const isTransferRecurring = (rec: { type?: string | null } | null | undefined) => rec?.type === 'transfer'

/**
 * A bill: money that goes out and is spent. Neither pay nor a transfer, which
 * is what every bill total, bill reminder and forecast outflow has to ask.
 * "Not income" stopped being enough when transfers arrived: a transfer
 * counted as a bill would add the savings you move on payday to your bills.
 */
export const isBillRecurring = (rec: { type?: string | null } | null | undefined) =>
  !isIncomeRecurring(rec) && !isTransferRecurring(rec)

/** How many days a month has. @param month zero-based */
const lastDayOf = (year: number, month: number) => new Date(year, month + 1, 0).getDate()

/**
 * The day of the month to step from: the intended one, when the date in hand
 * is that day as far as its month allows.
 *
 * A bill due on the 31st sits on Feb 28 for a month. Stepping from that date
 * alone says "the 28th", and every month after is the 28th for good - the
 * intended day was lost the first time a short month clamped it. So a row
 * keeps the day it was SET to (`dueDay`) and each step clamps from that.
 *
 * The anchor is trusted only while the date agrees with it. If something moved
 * the date to another day without moving the anchor - a sync from a device
 * that does not know about it, an edit that predates it - the date wins, which
 * is what stepping from the date alone did before anchors existed.
 *
 * @param d       the date being stepped from
 * @param anchor  the intended day of the month, 1-31
 */
function dayToStepFrom(d: Date, anchor?: number | null) {
  const want = Math.trunc(Number(anchor))
  if (!(want >= 1 && want <= 31)) return d.getDate()
  const reachable = Math.min(want, lastDayOf(d.getFullYear(), d.getMonth()))
  return reachable === d.getDate() ? want : d.getDate()
}

/**
 * The day of the month a date is "really" due on, as a number: the date's own
 * day, or `anchor` when the date agrees with it (see dayToStepFrom). Null for
 * a date that is not one. What a bill's `dueDay` is set to.
 *
 * @param dateStr  YYYY-MM-DD
 * @param anchor  a day already on record for this date
 */
export function dueDayOf(dateStr?: string, anchor?: number | null): number | null {
  const d = parseDateLocal(dateStr)
  return d ? dayToStepFrom(d, anchor) : null
}

/** Whether stepping a frequency moves by whole months, so a due day means something. */
export const stepsByMonth = (frequency: string) => FREQ_BY_VALUE[frequency]?.step?.unit === 'month'

/**
 * Advance a date string forward by one frequency period.
 * Returns a YYYY-MM-DD string.
 *
 * `anchorDay` is the day of the month the item is really due (a recurring
 * row's `dueDay`). Leave it out and the day of `dateStr` is used, which is how
 * this always worked - and is why a bill due on the 31st ended up on the 28th
 * for good after its first February. With it, Jan 31 steps to Feb 28 and then
 * to Mar 31. It only matters for the month-based frequencies.
 */
export function advanceNextDate(
  dateStr: string,
  frequency: string,
  anchorDay?: number | null,
  semiDays?: readonly number[] | null,
) {
  const step = FREQ_BY_VALUE[frequency]?.step
  const d = parseDateLocal(dateStr) ?? new Date(dateStr)
  // An unknown frequency stays put - on the same LOCAL day, not the UTC one.
  if (!step) return toDateInput(d)

  if (step.unit === 'semimonth') {
    /* Twice a month on the two days the item was set to: the payroll
       cut-offs, the 15th and the last day, unless it says otherwise (the
       10th and the 25th). Not "every 15 days", which drifts off both within
       a quarter. A date that is on neither - one typed before this existed -
       lands on the next of the two. */
    return nextCutoff(d, semiDaysOf(semiDays), false)
  } else if (step.unit === 'day') {
    d.setDate(d.getDate() + step.n)
  } else {
    /* Reset to the 1st before moving, then clamp. Adding a month to Jan 31
       lands on Mar 2 otherwise, because Feb has no 31st and the overflow
       carries - and a bill due on the 31st would walk forward through the
       calendar a day or two every quarter. Clamping keeps it on the last day
       of the target month.

       What it clamps FROM is the intended day, not the date's own. From the
       date alone a Jan 31 bill became Feb 28 and then Mar 28 - the 31st was
       gone for good after the first short month. dayToStepFrom keeps it, so
       the sequence is Jan 31, Feb 28, Mar 31, Apr 30. With no anchor it is the
       date's own day, as before. */
    const day = dayToStepFrom(d, anchorDay)
    d.setDate(1)
    d.setMonth(d.getMonth() + step.n)
    const lastOfTarget = new Date(d.getFullYear(), d.getMonth() + 1, 0).getDate()
    d.setDate(Math.min(day, lastOfTarget))
  }

  /* Local, not toISOString: the date is a calendar day, and in UTC+8 an
     ISO conversion of a local midnight lands on the previous day. */
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * A date `months` months on, keeping the day of the month `dateStr` started
 * on: an installment bought on the 31st is due on Feb 28 and then Mar 31, not
 * on the 28th from then on. Stepping one month at a time from the previous
 * result is what lost the day.
 *
 * @param dateStr  YYYY-MM-DD
 */
export function monthsAfter(dateStr: string, months: number) {
  const anchor = dueDayOf(dateStr)
  let out = dateStr
  for (let i = 0; i < months; i++) out = advanceNextDate(out, 'monthly', anchor)
  return out
}

/** Normalize an amount to its monthly equivalent. */
export function toMonthlyAmount(amount: number | null | undefined, frequency: string) {
  return (amount ?? 0) * (FREQ_BY_VALUE[frequency]?.perMonth ?? 1)
}

// ── Shared vocabulary ────────────────────────────────────────────────────────
//
// The list and the detail page have to agree on what "Monthly" is called, on
// what counts as overdue, and on how a due date is worded. When these lived in
// Recurring.tsx the detail page could only have its own copy, and two copies
// of "is this overdue?" is how a row ends up amber on one screen and red on
// the next.

/**
 * Every frequency, and everything that follows from it.
 *
 * `step` advances a due date, `perMonth` normalises an amount, and the three
 * labels are what the list, the hero and a chip each need. They live in one
 * row per frequency on purpose: the first version had the labels here and the
 * arithmetic in two switch statements further down, so adding "quarterly"
 * meant editing three places and a bill added on the fourth would have had a
 * name, no way to advance its date, and a monthly cost of its full amount.
 *
 * perMonth is stated rather than derived from `step`. A month is not 30.44
 * days for a bill that arrives on the 8th - monthly, quarterly and yearly
 * divide exactly, and only the day-stepped ones need the average.
 */
export const FREQ_OPTIONS = [
  { value: 'daily', label: 'Daily', short: 'day', every: 'day', step: { unit: 'day', n: 1 }, perMonth: 30.44 },
  { value: 'weekly', label: 'Weekly', short: 'wk', every: 'week', step: { unit: 'day', n: 7 }, perMonth: 52 / 12 },
  {
    value: 'fortnightly',
    label: 'Every 2 weeks',
    short: '2wk',
    every: '2 weeks',
    step: { unit: 'day', n: 14 },
    perMonth: 26 / 12,
  },
  /* The 15th and the last day - how pay lands in the Philippines. See
     advanceNextDate, and snapToCutoff for where a new one starts. */
  {
    value: 'semimonthly',
    label: 'Twice a month',
    short: '½mo',
    every: 'half month',
    step: { unit: 'semimonth', n: 1 },
    perMonth: 2,
  },
  { value: 'monthly', label: 'Monthly', short: 'mo', every: 'month', step: { unit: 'month', n: 1 }, perMonth: 1 },
  {
    value: 'quarterly',
    label: 'Quarterly',
    short: 'qtr',
    every: 'quarter',
    step: { unit: 'month', n: 3 },
    perMonth: 1 / 3,
  },
  {
    value: 'semiannual',
    label: 'Every 6 months',
    short: '6mo',
    every: '6 months',
    step: { unit: 'month', n: 6 },
    perMonth: 1 / 6,
  },
  { value: 'yearly', label: 'Yearly', short: 'yr', every: 'year', step: { unit: 'month', n: 12 }, perMonth: 1 / 12 },
]

const FREQ_BY_VALUE = Object.fromEntries(FREQ_OPTIONS.map(f => [f.value, f]))

/** Commonest first: how the All tab groups, and how a picker should order. */
export const FREQ_ORDER = [
  'monthly',
  'semimonthly',
  'weekly',
  'fortnightly',
  'quarterly',
  'semiannual',
  'yearly',
  'daily',
]

/** The payroll cut-offs: the 15th and the last day of the month. */
export const DEFAULT_SEMI_DAYS: readonly [number, number] = [15, 31]

/**
 * The two days a twice-a-month item falls on, as stored: each 1 to 31,
 * earliest first. 31 is "the last day": a month without a 31st clamps it to
 * its own last day, which is what the last day means. Anything that is not
 * two different days - a row from before this, or one damaged on the way -
 * is the cut-offs.
 */
export function semiDaysOf(days?: readonly number[] | null): [number, number] {
  const ok = (n: unknown) => Number.isInteger(n) && (n as number) >= 1 && (n as number) <= 31
  if (!Array.isArray(days) || days.length !== 2 || !days.every(ok) || days[0] === days[1]) {
    return [...DEFAULT_SEMI_DAYS]
  }
  const [a, b] = days
  return a < b ? [a, b] : [b, a]
}

/**
 * The first of an item's two days after (or, with `orSame`, on) a date,
 * each clamped to the month it lands in.
 */
function nextCutoff(d: Date, [a, b]: [number, number], orSame: boolean): string {
  const at = (y: number, m: number, day: number) => new Date(y, m, Math.min(day, lastDayOf(y, m)))
  const y = d.getFullYear()
  const m = d.getMonth()
  const day = d.getDate()
  const after = (c: Date) => (orSame ? c.getDate() >= day : c.getDate() > day)
  for (const pick of [at(y, m, a), at(y, m, b)]) if (after(pick)) return toDateInput(pick)
  return toDateInput(at(y, m + 1, a))
}

/**
 * Where a twice-a-month item starts: the first of its two days - the 15th
 * and the last day unless it was set to others - on or after the date chosen.
 *
 * @param dateStr  YYYY-MM-DD
 * @param semiDays  the item's two days (semiDaysOf)
 */
export function snapToCutoff(dateStr: string, semiDays?: readonly number[] | null): string {
  const d = parseDateLocal(dateStr)
  if (!d) return dateStr
  return nextCutoff(d, semiDaysOf(semiDays), true)
}

/** One of an item's two days, as said: "10th", or "last day" for 31. */
export const semiDayWord = (n: number) => (n >= 31 ? 'last day' : ordinal(n))

/** An item's two days as a phrase: "15th and last day", "10th and 25th". */
export function semiDaysLabel(days?: readonly number[] | null): string {
  const [a, b] = semiDaysOf(days)
  return `${semiDayWord(a)} and ${semiDayWord(b)}`
}

/**
 * How often, in words, for a row: "Monthly", or for twice a month the two
 * days themselves, "10th and 25th".
 */
export function repeatsLabel(rec: { frequency: string; semiDays?: readonly number[] | null }): string {
  if (rec.frequency === 'semimonthly') return `Twice a month, ${semiDaysLabel(rec.semiDays)}`
  return FREQ_LABEL[rec.frequency] ?? rec.frequency
}

/** "15th", "1st", "22nd". */
export function ordinal(n: number) {
  const s = ['th', 'st', 'nd', 'rd']
  const v = n % 100
  return `${n}${s[(v - 20) % 10] || s[v] || s[0]}`
}

export const FREQ_LABEL = Object.fromEntries(FREQ_OPTIONS.map(f => [f.value, f.label]))
export const FREQ_SHORT = Object.fromEntries(FREQ_OPTIONS.map(f => [f.value, f.short]))
/** A YYYY-MM-DD string as a local date, not a UTC one. */
export function parseDateLocal(str?: string | null): Date | null {
  if (!str) return null
  const [y, m, d] = String(str).slice(0, 10).split('-').map(Number)
  if (!y || !m || !d) return null
  const out = new Date(y, m - 1, d)
  return Number.isNaN(out.getTime()) ? null : out
}

/** Whole days from today to `dateStr`; negative when it has passed. */
export function daysUntil(dateStr?: string | null): number | null {
  const due = parseDateLocal(dateStr)
  if (!due) return null
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  return Math.round((due.getTime() - now.getTime()) / 86400000)
}

/**
 * How urgent a due date is, as a word and a tone.
 *
 * `tone` is a name rather than a class list so callers can render it at
 * whatever size they need - the detail page's hero and a 11px list row want
 * the same three states in very different type.
 *
 * Two wordings, for two places. `when` stands alone in a list and is a real
 * date: counted in weeks, Dec 31 and Jan 5 were both "1 week". `label` sits
 * beside a date already printed, where how far off it is adds something.
 */
export function dueStatus(dateStr?: string | null) {
  const due = parseDateLocal(dateStr)
  const n = daysUntil(dateStr)
  if (!due || n == null) return null
  if (n < 0) return { days: n, label: overdueBy(-n), when: overdueBy(-n), tone: 'late' }
  // A year only where the day alone could be read as an earlier one.
  const when = n > 364 ? fmtDateFull(dateStr) : dayName(due)
  if (n <= 1) return { days: n, label: when, when, tone: n === 0 ? 'late' : 'soon' }
  return { days: n, label: `In ${n} days`, when, tone: n <= 7 ? 'soon' : 'calm' }
}

/** Class list for a `dueStatus` tone. */
export const DUE_TONE = {
  late: 'text-red-500 dark:text-red-400 font-semibold',
  soon: 'text-amber-600 dark:text-amber-400 font-medium',
  calm: 'text-slate-500 dark:text-slate-400',
}

/** "Sep 14, 2026" — for a date far enough out that the year matters. */
export function fmtDateFull(str?: string | null) {
  const d = parseDateLocal(str)
  return d ? d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: 'numeric' }) : ''
}

/**
 * The billing line: "Next billing tomorrow — Nov 22."
 *
 * Relative wording only where it beats the date itself. Past a week out
 * "in 23 days" is arithmetic the date already answers, so it drops the
 * preamble and just says when.
 */
export function billingLine(dateStr?: string | null, income = false) {
  if (income) return incomeLine(dateStr)
  const d = parseDateLocal(dateStr)
  if (!d) return 'No date set'
  // A date that parses is a number of days away.
  const n = daysUntil(dateStr)!
  const when = fmtDateFull(dateStr)
  if (n < 0) return `Overdue since ${when}`
  if (n === 0) return `Billing today · ${when}`
  if (n === 1) return `Next billing tomorrow · ${when}`
  if (n <= 7) return `Next billing in ${n} days · ${when}`
  return `Next billing ${when}`
}

/**
 * The same line for a transfer: it moves rather than bills, and one whose day
 * has passed is waiting to be moved, not overdue - nobody is owed.
 */
export function transferDateLine(dateStr?: string | null) {
  const d = parseDateLocal(dateStr)
  if (!d) return 'No date set'
  // A date that parses is a number of days away.
  const n = daysUntil(dateStr)!
  const when = fmtDateFull(dateStr)
  if (n < 0) return `Not moved yet · since ${when}`
  if (n === 0) return `Moves today · ${when}`
  if (n === 1) return `Moves tomorrow · ${when}`
  if (n <= 7) return `Moves in ${n} days · ${when}`
  return `Next on ${when}`
}

/**
 * The same line for income: it arrives rather than bills, and a date that
 * has passed is not "overdue" - it is waiting to be marked received.
 */
export function incomeLine(dateStr?: string | null) {
  const d = parseDateLocal(dateStr)
  if (!d) return 'No date set'
  // A date that parses is a number of days away.
  const n = daysUntil(dateStr)!
  const when = fmtDateFull(dateStr)
  if (n < 0) return `Expected ${when} · not marked yet`
  if (n === 0) return `Arrives today · ${when}`
  if (n === 1) return `Arrives tomorrow · ${when}`
  if (n <= 7) return `Arrives in ${n} days · ${when}`
  return `Next on ${when}`
}
