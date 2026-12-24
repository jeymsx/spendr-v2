import { billCategories } from '@/features/budget/lib/billLimits'
import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit, monthKey, prevMonth } from '@/features/budget/lib/rollover'
import { isIncome, isLimitSpend, isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { roundMoney } from '@/shared/lib/money/currency'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'

import type { Period } from './intent'
import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'
import type { Account, Category, Debt, Goal, Recurring, Transaction, TripRow, WishRow } from '@/types'

/** Everything an answer may be worked out from: the tables as they stand, and the sums other screens already show. */
export interface Ledger {
  now: Date
  accounts: Account[]
  transactions: Transaction[]
  categories: Category[]
  recurring: Recurring[]
  debts: Debt[]
  goals: Goal[]
  wishes: WishRow[]
  trips: TripRow[]
  /** What Home says is left, so the two can never disagree. */
  left: LeftToSpend | null
  /** Whether limits carry over unless a category says otherwise. */
  carryAll: boolean
}

export const median = (list: readonly number[]): number => {
  if (!list.length) return 0
  const s = [...list].sort((a, b) => a - b)
  const mid = Math.floor(s.length / 2)
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

// ── A stretch of days ───────────────────────────────────────────────────────

export interface Range {
  /** YYYY-MM-DD, both ends counted. */
  from: string
  to: string
  /** As it ends a sentence: "this month", "since Dec 15". */
  words: string
}

const SHORT = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
export const shortDay = (d: Date): string => SHORT.format(d)
const day = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)

export function rangeOf(period: Period, { now, left }: Pick<Ledger, 'now' | 'left'>): Range {
  const today = toDateInput(now)
  const upToday = (from: Date, words: string): Range => ({ from: toDateInput(from), to: today, words })
  // Weeks start on Monday, as the app's calendars do.
  const monday = day(now, -((now.getDay() + 6) % 7))
  switch (period) {
    case 'today':
      return { from: today, to: today, words: 'today' }
    case 'yesterday': {
      const d = toDateInput(day(now, -1))
      return { from: d, to: d, words: 'yesterday' }
    }
    case 'this week':
      return upToday(monday, 'this week')
    case 'last week':
      return { from: toDateInput(day(monday, -7)), to: toDateInput(day(monday, -1)), words: 'last week' }
    case 'last month':
      return {
        from: toDateInput(new Date(now.getFullYear(), now.getMonth() - 1, 1)),
        to: toDateInput(new Date(now.getFullYear(), now.getMonth(), 0)),
        words: 'last month',
      }
    case 'this year':
      return upToday(new Date(now.getFullYear(), 0, 1), 'this year')
    case 'since payday': {
      const paid = left?.period.landed?.date
      return paid ? upToday(paid, `since ${shortDay(paid)}`) : upToday(day(now, -13), 'in the last 2 weeks')
    }
    default:
      return upToday(new Date(now.getFullYear(), now.getMonth(), 1), 'this month')
  }
}

/** What was spent in it, refunds included, a plan as one purchase, newest first. */
export function spentIn(transactions: readonly Transaction[], range: Pick<Range, 'from' | 'to'> | null): Transaction[] {
  return spendingRows([...transactions])
    .filter(t => {
      if (!isSpend(t)) return false
      const on = isoToDateInput(t.date)
      return !range || (on >= range.from && on <= range.to)
    })
    .sort((a, b) => String(b.date).localeCompare(String(a.date)))
}

export const total = (rows: readonly Transaction[]): number => roundMoney(rows.reduce((s, t) => s + txBase(t), 0))

// ── What a month usually is ─────────────────────────────────────────────────

/** Six is long enough for an odd month not to matter, and short enough to still be you. */
const MONTHS_BACK = 6
/** A ledger begun after this day of a month has only part of that month. */
const FULL_FROM = 5

export interface Usual {
  /** The full months looked at, newest first: 'YYYY-MM'. */
  months: string[]
  /** What each category took in each of them, by name, in the order of `months`. */
  by: Map<string, number[]>
  /** What came in, in the same order. */
  income: number[]
}

/** The months to compare with: whole ones, before this, back to when the ledger starts. */
export function fullMonths(transactions: readonly Transaction[], now: Date): string[] {
  let first = ''
  for (const t of transactions) if (t.date && (!first || t.date < first)) first = t.date
  if (!first) return []
  const start = isoToDateInput(first)
  const out: string[] = []
  let key = prevMonth(monthKey(now))
  while (
    out.length < MONTHS_BACK &&
    (key > start.slice(0, 7) || (key === start.slice(0, 7) && Number(start.slice(8)) <= FULL_FROM))
  ) {
    out.push(key)
    key = prevMonth(key)
  }
  return out
}

/**
 * What the last months came to, by category.
 *
 * @param through  only up to this day of each, to compare a month still
 *                 running with the same stretch of the ones before it
 */
export function usualMonths(ledger: Pick<Ledger, 'transactions' | 'now'>, through = 31): Usual {
  const months = fullMonths(ledger.transactions, ledger.now)
  const at = new Map(months.map((m, i) => [m, i]))
  const by = new Map<string, number[]>()
  const income = months.map(() => 0)
  for (const t of spendingRows(ledger.transactions)) {
    const on = isoToDateInput(t.date)
    const i = at.get(on.slice(0, 7))
    if (i === undefined || Number(on.slice(8)) > through) continue
    if (isIncome(t)) income[i] += txBase(t)
    // A trip has money of its own, so it says nothing about an ordinary month.
    if (!isLimitSpend(t)) continue
    const name = t.category || 'Others'
    const row = by.get(name) ?? months.map(() => 0)
    row[i] += txBase(t)
    by.set(name, row)
  }
  return { months, by, income }
}

/** What a category usually takes in a month: the middle one, so one big month does not set it. */
export const usualFor = (u: Usual, category: string): number => roundMoney(median(u.by.get(category) ?? []))

/** What an ordinary month brings in, takes, and leaves. Null until there are months enough to say. */
export function usualBalance(ledger: Pick<Ledger, 'transactions' | 'now'>) {
  const u = usualMonths(ledger)
  if (u.months.length < 2) return null
  const income = roundMoney(median(u.income))
  const out = roundMoney(median(u.months.map((_, i) => [...u.by.values()].reduce((s, row) => s + row[i], 0))))
  return { income, out, spare: roundMoney(income - out) }
}

// ── This month's limits ─────────────────────────────────────────────────────

export interface LimitNow {
  category: string
  /** In force this month, with what was carried in. */
  limit: number
  /** As set, before anything carried. */
  set: number
  spent: number
  /** There for a bill, which is meant to use all of it. */
  forBill: boolean
}

export function limitsNow({ now, transactions, categories, recurring, carryAll }: Ledger): LimitNow[] {
  const month = monthKey(now)
  const today = toDateInput(now)
  const spent = new Map<string, number>()
  for (const t of spendingRows(transactions)) {
    const on = isoToDateInput(t.date)
    if (!isLimitSpend(t) || on.slice(0, 7) !== month || on > today) continue
    const name = t.category as string
    spent.set(name, (spent.get(name) ?? 0) + txBase(t))
  }
  const bills = billCategories(categories, recurring)
  return categories.filter(isBudgeted).map(cat => ({
    category: cat.name,
    limit: effectiveLimit({ cat, txs: transactions, month, globalDefault: carryAll }).effective,
    set: cat.budget ?? 0,
    spent: roundMoney(spent.get(cat.name) ?? 0),
    forBill: bills.has(cat.name),
  }))
}

// ── What can give and what cannot ───────────────────────────────────────────

const NEEDS =
  /\b(grocer\w*|bills?|rent|housing|mortgage|amortization|transpo\w*|commute|gas|fuel|health\w*|medic\w*|educ\w*|school|tuition|insur\w*|utilit\w*|electric\w*|kuryente|water|tubig|internet|family|parents|baby|kids|pets?|loans?|tax\w*|fees?|interest|donations?|tithes?)\b/i

/** Whether cutting it is a real choice. By name, since that is all a category says about itself. */
export const isNeed = (category: string): boolean => NEEDS.test(category)

/** A limit somebody would set by hand: round, and never under what was asked for. */
export function niceLimit(v: number): number {
  const step = v < 1000 ? 50 : v < 5000 ? 100 : v < 20000 ? 500 : 1000
  return Math.ceil((v - 0.005) / step) * step
}
