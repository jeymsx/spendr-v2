import { isFlowRow, isSpend } from '@/features/transactions/lib/flows'
import { isInstallmentRow, spendingRows } from '@/features/transactions/lib/installments'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput, txMonthKey } from '@/shared/lib/txDate'

import { MONTH_NAMES, foldLabel, isPurchase, monthKeyOf, purchasesIn } from './recap'
import { median } from './yearRecap'

import type { PriceOf } from './recap'
import type { YearMonth, YearRecap } from './yearRecap'
import type { Transaction } from '@/types'

/**
 * One sentence about this person's year that no other slide says.
 *
 * ── Rules, not a model ──
 *
 * Seven things a year can show, each with a floor under which it is noise and
 * a score for how much it stands out. The best one is said. When none clears
 * its floor there is no line, and no slide: a year with little in it is not
 * given a sentence that could be anyone's.
 *
 * ── Always true ──
 *
 * Every sentence is a plain statement of what the ledger holds, over the days
 * it names. "First logged", not "discovered"; "the first time" only when it
 * was never in the ledger before, in any year. The figures beside each other
 * are rounded first and compared after, so the difference on the slide is the
 * difference anyone gets from the two numbers under it.
 *
 * ── Not said twice ──
 *
 * The other slides have the totals, the dearest and cheapest month, what grew,
 * the go-to place, the days logged and the budgets. Where one of these comes
 * close, it steps aside: the go-to place is never the new one, a streak that
 * was the whole year is the days slide again, and a weekend day says nothing
 * to someone just called The Weekender.
 */

export interface YearLine {
  key: 'kept' | 'eased' | 'arrived' | 'trip' | 'steady' | 'streak' | 'weekday'
  text: string
  /** The figures behind it, smaller. */
  sub: string
  score: number
}

export interface YearLineInput {
  recap: YearRecap
  transactions: Transaction[]
  /** The personality on the slide before (yearPersonality.ts). */
  personality?: string
  /** Money, in the ledger's currency. */
  fmt: (v: number) => string
  priceOf?: PriceOf
  now?: Date
}

/** Not a spending habit: paying one down faster or slower is not "less on" anything. */
const NOT_A_HABIT = /\b(debts?|loans?|others?|uncategori[sz]ed|transfers?|fees?|interest)\b/i
const DAYS = ['Sundays', 'Mondays', 'Tuesdays', 'Wednesdays', 'Thursdays', 'Fridays', 'Saturdays']

const mean = (xs: number[]) => xs.reduce((s, x) => s + x, 0) / Math.max(1, xs.length)
const index = (m: YearMonth) => Number(m.month.slice(5)) - 1
/** One month after another, none skipped: "from January to March" has to be all of them. */
const inARow = (ms: YearMonth[]) => ms.every((m, i) => i === 0 || index(m) === index(ms[i - 1]) + 1)
const nth = (day: string) => {
  const [y, m, d] = day.split('-').map(Number)
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000)
}
const dayName = (day: string) => `${MONTH_NAMES[Number(day.slice(5, 7)) - 1]} ${Number(day.slice(8))}`
/** "December 19 to 21", "April 28 to May 2", "June 4". */
function stretch(from: string, to: string) {
  if (from === to) return dayName(from)
  return `${dayName(from)} to ${from.slice(0, 7) === to.slice(0, 7) ? Number(to.slice(8)) : dayName(to)}`
}

/** A name as it was typed, cut at a word when it is long: the end of the sentence matters more than the end of it. */
function named(label: string) {
  if (label.length <= 40) return label
  const cut = label.slice(0, 38)
  const word = cut.lastIndexOf(' ')
  return `${(word > 16 ? cut.slice(0, word) : cut).replace(/[\s,.;:&-]+$/, '')}…`
}

/** Every line the year could have, the most notable first. */
export function yearLines({
  recap: y,
  transactions,
  personality,
  fmt,
  priceOf = txBase,
  now = new Date(),
}: YearLineInput): YearLine[] {
  const out: YearLine[] = []
  const current = monthKeyOf(now)
  const posted = spendingRows(transactions).filter(t => t && isFlowRow(t) && (t.date ?? '') <= now.toISOString())
  const inYear = posted.filter(t => {
    const k = txMonthKey(t.date)
    return !!k && k.startsWith(`${y.year}-`) && k < current
  })
  const expenses = inYear.filter(isSpend)
  const begun = posted.reduce((first, t) => (!first || t.date < first ? t.date : first), '')
  if (!begun) return out
  const firstEver = isoToDateInput(begun)

  /* Whole months only: a ledger begun on the 20th has a first month that is
     cheap for no reason of anyone's. */
  const whole = y.months.filter(m => m.active && !(m.month === firstEver.slice(0, 7) && Number(firstEver.slice(8)) > 1))

  // ── Kept more, by the end ──
  const early = whole.slice(0, 3)
  const late = whole.slice(-3)
  if (whole.length >= 6 && inARow(early) && inARow(late) && [...early, ...late].every(m => m.income > 0)) {
    const kept = (m: YearMonth) => m.income - m.spent
    const before = Math.round(mean(early.map(kept)))
    const after = Math.round(mean(late.map(kept)))
    const least = Math.max(before * 0.2, mean(early.map(m => m.income)) * 0.03)
    /* The middle one of the last three has to show it too: a 13th month pay
       in December is one good month, not a year that changed. */
    if (before > 0 && after - before >= least && median(late.map(kept)) - before >= least) {
      out.push({
        key: 'kept',
        text: `By ${late[2].label}, you kept ${fmt(after - before)} more a month.`,
        sub: `${fmt(before)} a month from ${early[0].label} to ${early[2].label}, ${fmt(after)} from ${late[0].label} to ${late[2].label}`,
        score: 62 + Math.min((after - before) / before, 1) * 25,
      })
    }
  }

  // ── A category that came down after June ──
  const first = whole.filter(m => index(m) < 6)
  const second = whole.filter(m => index(m) >= 6)
  if (first.length >= 3 && second.length >= 3) {
    let best: YearLine | null = null
    for (const c of y.categories) {
      if (NOT_A_HABIT.test(c.name)) continue
      const each = (ms: YearMonth[]) => ms.map(m => c.byMonth[index(m)] ?? 0)
      const before = Math.round(mean(each(first)))
      const after = Math.round(mean(each(second)))
      // Still bought in half of the months after: gone altogether is a category renamed, more often than not.
      const still = each(second).filter(v => v > 0).length
      if (!(before > 0) || !(after > 0) || still < second.length / 2) continue
      // And the middle month before has to be dearer too, or it is one big month that did not come again.
      if (each(first).filter(v => v > 0).length < 3 || after > median(each(first)) * 0.75) continue
      const down = 1 - after / before
      if (down < 0.25 || before - after < y.usualMonth * 0.03) continue
      const score = 50 + Math.min(down, 0.7) * 30
      if (!best || score > best.score)
        best = {
          key: 'eased',
          text: `You spent ${Math.round(down * 100)}% less on ${named(c.name)} after June.`,
          sub: `${fmt(before)} a month before, ${fmt(after)} a month after`,
          score,
        }
    }
    if (best) out.push(best)
  }

  // ── Somewhere new ──
  const refunds = expenses.filter(t => t.refundOf)
  const visits = new Map<string, { labels: Map<string, number>; days: string[] }>()
  const byDay = new Map<string, Transaction[]>()
  for (const t of expenses) {
    if (t.refundOf) continue
    const day = isoToDateInput(t.date)
    const rows = byDay.get(day)
    if (rows) rows.push(t)
    else byDay.set(day, [t])
  }
  let bought = 0
  const perWeekday = new Array<number>(7).fill(0)
  for (const day of [...byDay.keys()].sort()) {
    const dow = new Date(`${day}T12:00:00`).getDay()
    for (const p of purchasesIn([...(byDay.get(day) ?? []), ...refunds], priceOf)) {
      if (!(p.amount > 0.004)) continue
      bought++
      perWeekday[dow]++
      // "Coffee" under Coffee is a category, not somewhere.
      if (!p.place || p.place === foldLabel(p.category)) continue
      const v = visits.get(p.place) ?? { labels: new Map<string, number>(), days: [] }
      v.labels.set(p.description, (v.labels.get(p.description) ?? 0) + 1)
      v.days.push(day)
      visits.set(p.place, v)
    }
  }
  {
    const known = new Set<string>()
    const automatic = new Set<string>()
    for (const t of posted) {
      const label = foldLabel(String(t.description ?? '').trim())
      if (!label) continue
      if (isoToDateInput(t.date) < `${y.year}-01-01`) known.add(label)
      if (t.recurringId != null || t.recurringSyncId || isInstallmentRow(t)) automatic.add(label)
    }
    const goTo = y.goTo ? foldLabel(y.goTo.label) : ''
    let best: YearLine | null = null
    for (const [place, v] of visits) {
      const from = v.days[0]
      const to = v.days[v.days.length - 1]
      if (v.days.length < 10 || place === goTo || known.has(place) || automatic.has(place)) continue
      // New to them, not only to the ledger; and a habit, not a busy week.
      if (nth(from) - nth(firstEver) < 60 || new Set(v.days.map(d => d.slice(0, 7))).size < 3) continue
      const score = 56 + Math.min(v.days.length, 40) / 2
      if (best && score <= best.score) continue
      const label = [...v.labels].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0]
      best = {
        key: 'arrived',
        text: `You first logged ${named(label)} in ${MONTH_NAMES[Number(from.slice(5, 7)) - 1]}, then ${v.days.length - 1} more times.`,
        sub: `The first on ${dayName(from)}, the latest on ${dayName(to)}`,
        score,
      }
    }
    if (best) out.push(best)
  }

  // ── A trip ──
  const tags = new Map<string, { amount: number; days: string[]; every: boolean }>()
  for (const t of expenses) {
    for (const tag of new Set(t.tags ?? [])) {
      const e = tags.get(tag) ?? { amount: 0, days: [], every: true }
      e.amount += priceOf(t)
      e.days.push(isoToDateInput(t.date))
      // A tag that is also on everyday entries is a label, not a trip.
      if (!t.outsideLimits) e.every = false
      tags.set(tag, e)
    }
  }
  const trip = [...tags].filter(([, e]) => e.every && e.days.length >= 3).sort((a, b) => b[1].amount - a[1].amount)[0]
  if (trip && y.spent > 0 && trip[1].amount / y.spent >= 0.03) {
    const [tag, e] = trip
    const days = e.days.sort()
    out.push({
      key: 'trip',
      text: `${fmt(e.amount)} of your year went to #${tag}.`,
      sub: `${days.length} entries, ${stretch(days[0], days[days.length - 1])}`,
      score: 56 + Math.min(e.amount / y.spent, 0.2) * 100,
    })
  }

  // ── No month far from the usual one ──
  const active = y.months.filter(m => m.active)
  if (active.length >= 8 && whole.length === active.length && inARow(active) && y.usualMonth > 0) {
    const most = Math.max(...active.map(m => Math.abs(m.spent - y.usualMonth) / y.usualMonth))
    // Up, never down: "within 14%" has to hold for the month at 13.6.
    const pct = Math.max(1, Math.ceil(most * 100 - 1e-9))
    if (pct <= 15) {
      const spent = active.map(m => m.spent)
      out.push({
        key: 'steady',
        text: `Every month came within ${pct}% of your usual one.`,
        sub: `Between ${fmt(Math.min(...spent))} and ${fmt(Math.max(...spent))}, ${active.length} months in all`,
        score: 66 + (15 - pct),
      })
    }
  }

  // ── Days in a row ──
  {
    /* Written down by the person: a bill that posts itself is not a day logged. */
    const days = [
      ...new Set(
        inYear
          .filter(t => t.recurringId == null && !t.recurringSyncId && !isInstallmentRow(t))
          .map(t => isoToDateInput(t.date)),
      ),
    ].sort()
    let best = { from: 0, n: 0 }
    for (let i = 0, from = 0; i < days.length; i++) {
      if (i && nth(days[i]) !== nth(days[i - 1]) + 1) from = i
      if (i - from + 1 > best.n) best = { from, n: i - from + 1 }
    }
    // Nearly the whole year in a row is what the days slide has just said.
    if (best.n >= 14 && best.n < y.trackedDays * 0.9) {
      out.push({
        key: 'streak',
        text: `You logged ${best.n} days in a row.`,
        sub: stretch(days[best.from], days[best.from + best.n - 1]),
        score: 45 + Math.min(best.n, 120) / 4,
      })
    }
  }

  // ── A day of the week ──
  if (bought >= 60 && y.trackedDays >= 84) {
    const [top, next] = [...perWeekday].sort((a, b) => b - a)
    const dow = perWeekday.indexOf(top)
    const share = top / bought
    const weekend = dow === 0 || dow === 6
    if (share >= 0.2 && top >= next * 1.1 && !(weekend && personality === 'weekender')) {
      out.push({
        key: 'weekday',
        text: `You bought more on ${DAYS[dow]} than on any other day.`,
        sub: `${top} of ${bought} purchases`,
        score: 40 + Math.min(share - 0.2, 0.15) * 150,
      })
    }
  }

  return out.sort((a, b) => b.score - a.score)
}

/** The one line, or null when nothing about the year stands out enough to say. */
export const yearLine = (input: YearLineInput): YearLine | null => yearLines(input)[0] ?? null
