import { isEverydaySpend } from '@/features/insights/lib/forecast'
import { reasonFor } from '@/features/insights/lib/whyOver'
import { addDays, isoDay, startOfDay } from '@/features/payday/lib/days'
import { isBillRecurring } from '@/features/recurring/lib/recurring'
import { isSpend } from '@/features/transactions/lib/flows'
import { isInstallmentRow, spendingRows } from '@/features/transactions/lib/installments'
import { txBase } from '@/shared/lib/money/fxContext'

import type { WeekTry } from './weekTry'
import type { Category, Recurring, Transaction, TripRow } from '@/types'

/**
 * A look at one week, Monday to Sunday: what it cost next to a usual one, the
 * one or two categories that made the difference, and one small thing to try.
 *
 * ── Everyday spending only ──
 *
 * Rent falls in one week of four, so with bills in it every fourth week would
 * be "over" and the rest "under", and neither would mean anything. Bills,
 * installments and trips kept out of the limits are said beside it, by name,
 * and are never what a week is blamed for.
 *
 * ── A usual week ──
 *
 * The average of the eight full weeks before it, the dearest and the cheapest
 * set aside when there are enough of them: one new phone should not make the
 * next two months look careful. A week with nothing logged at all is a week
 * away from the app, not a free one, so it is not counted.
 *
 * ── Ordinary weeks ──
 *
 * Within 15% of usual, a week is ordinary, and that is all there is to say.
 */

/** The weeks that make a usual one, and the fewest that can. */
const LOOK_BACK = 8
const LEAST_WEEKS = 3
/** With this many, the dearest and the cheapest are set aside. */
const TRIM_FROM = 5
/** Within this share of usual, nothing needs explaining. */
const ORDINARY = 0.15
/** A category is worth naming from this share of the difference, and of a usual week. */
const LEAST_OF_DIFFERENCE = 0.3
const LEAST_OF_USUAL = 0.08
/** What to try has to be clearly less than the week that suggested it. */
const LEAST_CUT = 0.15
/** How long a category is left alone after "Not this week". */
const QUIET_WEEKS = 4

/** Not things anyone should be nudged to spend less on, and not up to a week's choices anyway. */
const NEEDS =
  /\b(rent|bills?|health|medic\w*|doctors?|hospital|dental|school|tuition|educat\w*|utilit\w*|electric\w*|water|internet|insur\w*|donat\w*|tithes?|church|baby|babies|kids?|child\w*|family|loans?|debts?|tax(es)?|fees?|interest|government|pets?)\b/i

export interface WeekRow {
  name: string
  category: Category | null
  /** Whole, in the ledger's currency. */
  spent: number
  usual: number
  /** How far from usual, always above zero: `more` says which way. */
  by: number
  more: boolean
  /** What was different, in a few words; empty when there is nothing sure to say. */
  reason: string
}

/** What the week also cost, kept out of the comparison. */
export interface Apart {
  what: 'bills' | 'plan' | 'trip'
  /** A trip's tag. */
  tag?: string
  amount: number
}

export interface Tried {
  category: string
  limit: number
  spent: number
  kept: boolean
}

export interface Idea {
  category: string
  /** Its usual week, rounded up. */
  limit: number
}

export interface WeekLook {
  /** The Monday and the Sunday. */
  from: Date
  to: Date
  /** Everyday spending, whole. */
  spent: number
  usual: number
  size: 'more' | 'less' | 'usual'
  /** One or two, or none in an ordinary week. */
  rows: WeekRow[]
  apart: Apart[]
  /** How last week's idea went, when it was taken up. */
  tried: Tried | null
  /** For the week after this one. */
  idea: Idea | null
}

export interface WeekInput {
  transactions: Transaction[]
  categories: Category[]
  recurring?: Pick<Recurring, 'name' | 'type' | 'active'>[]
  trips?: Pick<TripRow, 'tag' | 'outside'>[]
  tries?: WeekTry[]
  /** Any day of the week to look at. */
  week: Date
  /** The ledger's currency: what was tried in another one says nothing in this. */
  currency?: string
  priceOf?: (t: Transaction) => number
  now?: Date
}

const sum = (list: readonly number[]): number => list.reduce((s, n) => s + n, 0)

/** The Monday of a day's week, as Transactions and the calendar have weeks. */
export function mondayOf(day: Date): Date {
  const d = startOfDay(day)
  return addDays(d, -((d.getDay() + 6) % 7))
}

/** Up to the next round figure: ₱1,340 is ₱1,400, ₱7,420 is ₱7,500. */
export function roundUp(v: number): number {
  if (v <= 0) return 0
  const unit = 10 ** Math.floor(Math.log10(v))
  const step = v >= unit * 5 ? unit / 2 : unit / 10
  return Math.ceil(v / step - 1e-9) * step
}

/** Whether an entry is the everyday spending a week is compared by. */
function everyday(recurring: Pick<Recurring, 'name' | 'type' | 'active'>[]) {
  const billNames = new Set(
    recurring.filter(r => r.active !== false && isBillRecurring(r) && r.name).map(r => r.name.toLowerCase()),
  )
  const isBill = (t: Transaction) =>
    t.recurringId != null || !!t.recurringSyncId || billNames.has(String(t.description ?? '').toLowerCase())
  return { isBill, isEveryday: (t: Transaction) => isEverydaySpend(t) && !isBill(t) && !t.outsideLimits }
}

/** What a category has come to in a day's week, up to now: how something being tried is going. */
export function spentOn({
  category,
  transactions,
  recurring = [],
  week,
  priceOf = txBase,
}: Pick<WeekInput, 'transactions' | 'recurring' | 'week' | 'priceOf'> & { category: string }): number {
  const { isEveryday } = everyday(recurring)
  const from = mondayOf(week)
  const end = addDays(from, 7).getTime()
  const rows = transactions.filter(t => {
    const ms = Date.parse(t.date)
    return t.category === category && ms >= from.getTime() && ms < end && isEveryday(t)
  })
  return Math.max(0, Math.round(sum(rows.map(priceOf))))
}

/** Null when there is not enough to say anything true. */
export function weekLook({
  transactions,
  categories,
  recurring = [],
  trips = [],
  tries = [],
  week,
  currency,
  priceOf = txBase,
  now = new Date(),
}: WeekInput): WeekLook | null {
  const from = mondayOf(week)
  const end = addDays(from, 7)
  // Only a week that is over.
  if (end > now) return null

  const { isBill, isEveryday } = everyday(recurring)

  // ── Which weeks ──
  const at = (t: Transaction) => Date.parse(t.date)
  let first = Infinity
  for (const t of transactions) {
    const ms = at(t)
    if (ms < first) first = ms
  }
  // Begun on a Monday morning, the first week is a whole one.
  if (Number.isFinite(first)) first = startOfDay(new Date(first)).getTime()
  const starts = Array.from({ length: LOOK_BACK + 1 }, (_, i) => addDays(from, -7 * i))
  const bounds = starts.map((d, i) => [d.getTime(), (i ? starts[i - 1] : end).getTime()])
  const weekOf = (t: Transaction) => {
    const ms = at(t)
    return bounds.findIndex(([a, b]) => ms >= a && ms < b)
  }
  const logged = new Set<number>()
  const rowsOf: Transaction[][] = bounds.map(() => [])
  for (const t of transactions) {
    const w = weekOf(t)
    if (w < 0) continue
    logged.add(w)
    if (isEveryday(t)) rowsOf[w].push(t)
  }
  const mine = rowsOf[0]
  if (!mine.length) return null
  const cost = (rows: Transaction[]) => sum(rows.map(priceOf))
  let past = rowsOf.slice(1).filter((_, i) => logged.has(i + 1) && bounds[i + 1][0] >= first)
  if (past.length < LEAST_WEEKS) return null
  if (past.length >= TRIM_FROM) past = [...past].sort((a, b) => cost(a) - cost(b)).slice(1, -1)

  const spent = Math.round(cost(mine))
  const usual = Math.round(cost(past.flat()) / past.length)
  if (spent <= 0 || usual <= 0) return null
  const gap = spent - usual
  const size = Math.abs(gap) <= usual * ORDINARY ? 'usual' : gap > 0 ? 'more' : 'less'

  // ── What made the difference ──
  const catOf = new Map(categories.filter(c => c.type === 'expense').map(c => [c.name, c]))
  const of = (rows: Transaction[], name: string) => rows.filter(t => (t.category ?? '') === name)
  const names = [...new Set([...mine, ...past.flat()].map(t => t.category ?? ''))]
  const all = names
    .map(name => {
      const nowRows = of(mine, name)
      const before = of(past.flat(), name)
      const s = Math.round(cost(nowRows))
      const u = Math.round(cost(before) / past.length)
      return { name, nowRows, before, spent: s, usual: u, gap: s - u }
    })
    .sort((a, b) => Math.abs(b.gap) - Math.abs(a.gap) || a.name.localeCompare(b.name))
  const notable = all.filter(
    c => Math.abs(c.gap) >= Math.abs(gap) * LEAST_OF_DIFFERENCE && Math.abs(c.gap) >= usual * LEAST_OF_USUAL,
  )
  const withIt = notable.filter(c => c.gap > 0 === gap > 0)
  const against = notable.filter(c => c.gap > 0 !== gap > 0)
  /* The one that did most of it, then what went the other way, if anything
     did: a week is seldom all one thing. */
  const picked = size === 'usual' ? [] : [withIt[0], against[0] ?? withIt[1]].filter(Boolean)

  const rows = picked.map((c): WeekRow => {
    const more = c.gap > 0
    const often = c.before.some(t => priceOf(t) > 0)
    return {
      name: c.name || 'No category',
      category: catOf.get(c.name) ?? null,
      spent: c.spent,
      usual: c.usual,
      by: Math.abs(c.gap),
      more,
      reason: more ? reasonFor(c.nowRows, c.before, often ? past.length : 0, c.gap, priceOf) : '',
    }
  })

  const tried = triedIn(from, tries, currency, name => Math.round(cost(of(mine, name))))

  /* A category that costs something in most weeks, and cost more in this one.
     One big thing bought once is not a habit, and nothing to work on. */
  const usually = (name: string) => past.filter(w => of(w, name).length > 0).length > past.length / 2
  const nextWeek = isoDay(end)
  const quiet = new Set(
    tries
      .filter(t => t.answer === 'no' && t.week < nextWeek && t.week >= isoDay(addDays(end, -7 * QUIET_WEEKS)))
      .map(t => t.category),
  )
  // Just tried: asked for again the moment it did not work out, it would be nagging.
  if (tried) quiet.add(tried.category)
  const habit = all.find(
    c =>
      size !== 'usual' &&
      rows.some(r => r.more && r.category?.name === c.name) &&
      c.name !== 'Others' &&
      !NEEDS.test(c.name) &&
      !quiet.has(c.name) &&
      c.nowRows.length > 1 &&
      usually(c.name) &&
      roundUp(c.usual) <= c.spent * (1 - LEAST_CUT),
  )

  return {
    from,
    to: addDays(from, 6),
    spent,
    usual,
    size,
    // Said once: how the thing you tried went is the better line.
    rows: tried ? rows.filter(r => r.name !== tried.category) : rows,
    apart: apartFrom({ transactions, from, end, isBill, trips, priceOf }),
    tried,
    idea: habit ? { category: habit.name, limit: roundUp(habit.usual) } : null,
  }
}

function triedIn(
  from: Date,
  tries: WeekTry[],
  currency: string | undefined,
  spentOn: (category: string) => number,
): Tried | null {
  const week = isoDay(from)
  const t = tries.find(x => x.week === week && x.answer === 'yes' && (!currency || x.currency === currency))
  if (!t) return null
  const spent = Math.max(0, spentOn(t.category))
  return { category: t.category, limit: t.limit, spent, kept: spent <= t.limit }
}

/** The bills, installments and trips of the week, each as every other screen counts it. */
function apartFrom({
  transactions,
  from,
  end,
  isBill,
  trips,
  priceOf,
}: {
  transactions: Transaction[]
  from: Date
  end: Date
  isBill: (t: Transaction) => boolean
  trips: Pick<TripRow, 'tag' | 'outside'>[]
  priceOf: (t: Transaction) => number
}): Apart[] {
  const outside = new Set(trips.filter(t => t.outside !== false).map(t => t.tag))
  const onTrips = new Map<string, number>()
  let bills = 0
  let plans = 0
  // An installment plan is spent in full the day it was bought.
  for (const t of spendingRows(transactions)) {
    const ms = Date.parse(t.date)
    if (!isSpend(t) || !(ms >= from.getTime() && ms < end.getTime())) continue
    if (t.outsideLimits) {
      const tag = t.tags?.find(x => outside.has(x)) ?? t.tags?.[0] ?? ''
      onTrips.set(tag, (onTrips.get(tag) ?? 0) + priceOf(t))
    } else if (isInstallmentRow(t)) plans += priceOf(t)
    else if (isBill(t)) bills += priceOf(t)
  }
  const out: Apart[] = [
    { what: 'bills', amount: bills },
    { what: 'plan', amount: plans },
    ...[...onTrips].map(([tag, amount]): Apart => ({ what: 'trip', tag, amount })),
  ]
  return out.map(a => ({ ...a, amount: Math.round(a.amount) })).filter(a => a.amount > 0)
}
