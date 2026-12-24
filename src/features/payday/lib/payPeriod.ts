import { payName } from '@/features/insights/lib/incomeStreams'
import { isIncome } from '@/features/transactions/lib/flows'

import { addDays, dayOf, daysBetween, startOfDay } from './days'

import type { ForecastEvent } from '@/features/insights/lib/forecast'
import type { Transaction } from '@/types'

/**
 * From which payday to which: the stretch "left to spend" is about.
 *
 * ── What counts as a payday ──
 *
 * The pay the forecast already expects, from Recurring or found in the
 * ledger. Not every one of them: a ₱500 allowance between two salaries is not
 * the day the money has to last until, so a pay under a third of the largest
 * regular one is money that comes in, not a payday.
 *
 * ── When pay is late, or early ──
 *
 * Pay is never counted before it lands. Expected today and not in yet, the
 * money there is still has to do, so today is the day it runs to. Logged a
 * day or two before its date, it is that payday, and the next one is what
 * counts, whether or not the item on Recurring was marked.
 *
 * ── Without a payday ──
 *
 * Two weeks ahead, like the forecast, always from today. Somebody paid by the
 * day or every few days gets a week: a payday tomorrow would make "a day" the
 * whole of what they have.
 */

/** Without a payday to look to. */
export const WINDOW_DAYS = 14
/** Paid more often than weekly. */
export const SHORT_WINDOW_DAYS = 7
/** How far ahead a payday is looked for. */
export const LOOKAHEAD_DAYS = 45
/** How late pay can be and still be waited for. */
const LATE_DAYS = 5
/** Pay under this share of the largest regular one is not a payday. */
const MAIN_SHARE = 1 / 3
/** How far back an income is still the pay being lived on. */
const LANDED_DAYS = 45

export interface Landed {
  /** The day it came in. */
  date: Date
  /** All of the pay that came in that day, in the ledger's currency. */
  amount: number
}

export interface PayPeriod {
  /** The first day of it: when pay last came in, or two weeks ago without any. */
  from: Date
  /** The payday it runs to. Not included: that day's bills are the next salary's. */
  until: Date
  /** Days the money has to last, today included. At least one. */
  days: number
  /**
   * payday   the next pay is known, or the person picked the day
   * waiting  pay was due today or a few days ago and is not in yet
   * window   no payday to go by, so a fixed stretch from today
   */
  kind: 'payday' | 'waiting' | 'window'
  landed: Landed | null
  /** Whether the plan that was made is the one being lived on. */
  planned: boolean
}

/** One pay the forecast expects, on its own date. */
interface Expected {
  source: string
  on: Date
  name: string
  account: string | null
  amount: number
}

/** The forecast lists late pay under today; its own date is in its key. */
function expectedPays(events: readonly ForecastEvent[]): Expected[] {
  return events
    .filter(e => e.kind === 'income')
    .map(e => {
      const m = /^(.*):(\d{4}-\d{2}-\d{2})(:late)?$/.exec(e.key)
      return {
        source: m?.[1] ?? e.key,
        on: dayOf(m?.[2]) ?? startOfDay(e.date),
        name: payName(e.name),
        account: e.account,
        amount: e.amount,
      }
    })
    .sort((a, b) => a.on.getTime() - b.on.getTime())
}

function median(list: number[]): number {
  const s = [...list].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

export interface PeriodInput {
  /** What the forecast expects over at least LOOKAHEAD_DAYS. */
  events: readonly ForecastEvent[]
  transactions: readonly Transaction[]
  priceOf: (t: Transaction) => number
  now: Date
  /** The plan last made, if there is one. */
  plan?: { from: string; until: string } | null
}

export function payPeriod({ events, transactions, priceOf, now, plan = null }: PeriodInput): PayPeriod {
  const today = startOfDay(now)
  const pays = expectedPays(events)

  /* The gap between one pay and the next from the same place, and whether it
     comes round at all in the days looked at. */
  const bySource = new Map<string, Expected[]>()
  for (const p of pays) bySource.set(p.source, [...(bySource.get(p.source) ?? []), p])
  const gapOf = (source: string): number => {
    const list = bySource.get(source) ?? []
    let gap = Infinity
    for (let i = 1; i < list.length; i++) gap = Math.min(gap, Math.max(1, daysBetween(list[i - 1].on, list[i].on)))
    return gap
  }
  const often = pays.filter(p => gapOf(p.source) < 6)
  const spaced = pays.filter(p => gapOf(p.source) >= 6)
  /* Judged against pay that comes round, so a yearly bonus does not turn the
     monthly salary into small change. */
  const regular = spaced.filter(p => Number.isFinite(gapOf(p.source)))
  const largest = Math.max(0, ...(regular.length ? regular : spaced).map(p => p.amount))
  const main = spaced.filter(p => p.amount >= largest * MAIN_SHARE)

  const incomes = transactions
    .filter(t => isIncome(t) && !Array.isArray(t.settles) && t.category !== 'Debt Collection' && !!t.date)
    .map(t => ({ t, day: startOfDay(new Date(t.date)), amount: priceOf(t) }))
    .filter(x => x.amount > 0 && x.day <= today && daysBetween(x.day, today) <= 183)

  const isPay = (x: (typeof incomes)[number], p: Expected): boolean => {
    if (x.t.recurringId != null && p.source === `rec:${x.t.recurringId}`) return true
    const name = payName(x.t.description)
    if (name && name === p.name) return true
    return !!p.account && p.account === x.t.account && Math.abs(x.amount - p.amount) <= p.amount * 0.25
  }

  // ── The pay being lived on ──
  const known = incomes.filter(x => x.amount >= largest * MAIN_SHARE && main.some(p => isPay(x, p)))
  const half = incomes.length ? median(incomes.map(x => x.amount)) / 2 : 0
  /* Nothing expected, or none of it seen yet: the last income of a size
     worth planning around, which for someone paid by the project is the last
     project. */
  const pool = (known.length ? known : incomes.filter(x => x.amount >= half)).filter(
    x => daysBetween(x.day, today) <= LANDED_DAYS,
  )
  const lastDay = pool.reduce<Date | null>((d, x) => (!d || x.day > d ? x.day : d), null)
  const landed: Landed | null = lastDay && {
    date: lastDay,
    amount:
      Math.round(pool.filter(x => x.day.getTime() === lastDay.getTime()).reduce((s, x) => s + x.amount, 0) * 100) / 100,
  }

  const make = (kind: PayPeriod['kind'], until: Date, from?: Date): PayPeriod => ({
    from: from ?? landed?.date ?? addDays(today, -(WINDOW_DAYS - 1)),
    until,
    days: Math.max(1, daysBetween(today, until)),
    kind,
    landed,
    planned: false,
  })

  // ── A plan still running ──
  const planFrom = dayOf(plan?.from)
  const planUntil = dayOf(plan?.until)
  if (planFrom && planUntil && today >= planFrom && today < planUntil) {
    /* Its payday came a few days early: the next plan starts from there.
       Money that lands in the middle of it is only more money. */
    const early = !!lastDay && lastDay > planFrom && daysBetween(lastDay, planUntil) <= LATE_DAYS
    if (!early) return { ...make('payday', planUntil, planFrom), planned: true }
  }

  // ── The next payday ──
  for (const p of main) {
    const ago = daysBetween(p.on, today)
    if (-ago > LOOKAHEAD_DAYS) break
    // In already: on its day, or as early as half the gap to the one before.
    const early = Math.min(LATE_DAYS, Math.floor((gapOf(p.source) - 1) / 2))
    if (incomes.some(x => daysBetween(x.day, p.on) <= early && isPay(x, p))) continue
    if (ago > LATE_DAYS) continue
    if (ago < 0) return make('payday', p.on)
    /* The plan that ran up to this payday is still the one being lived on:
       what it left for the next salary is not owed until that salary is in. */
    const still = !!planFrom && !!planUntil && planUntil <= today && daysBetween(planUntil, today) <= LATE_DAYS
    return still ? { ...make('waiting', today, planFrom), planned: true } : make('waiting', today)
  }
  return make('window', addDays(today, often.length && !main.length ? SHORT_WINDOW_DAYS : WINDOW_DAYS))
}
