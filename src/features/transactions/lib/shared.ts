import { LOAN_INTEREST } from '@/features/accounts/lib/loans'
import { isoToDateInput } from '@/shared/lib/txDate'

import { isAdjustment } from './flows'
import { amountDisplay, TONE_CLASS } from './txMoney'

import type { Transaction } from '@/types'

/** "12:30 PM". The time under a transaction's description. */
export function fmtTime(isoStr: string | null | undefined) {
  if (!isoStr) return ''
  return new Date(isoStr).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', hour12: true })
}

// ── Date range helper ──────────────────────────────────────────────────────────

export function inDateRange(
  tx: { date?: string | null },
  range: string,
  customFrom?: string | null,
  customTo?: string | null,
) {
  if (range === 'all') return true
  const txDate = new Date(tx.date ?? 0)
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  if (range === 'week') {
    /* Monday, which is where the calendar's week starts (CalendarView). The
       filter began on Sunday, so on a Sunday "This week" held one day and on
       a Monday it still held yesterday - two weeks that disagreed about
       where one ended. getDay() is 0 for Sunday, so (day + 6) % 7 counts the
       days since Monday: Monday 0, Sunday 6. */
    const start = new Date(today)
    start.setDate(today.getDate() - ((today.getDay() + 6) % 7))
    return txDate >= start
  }
  if (range === 'month') {
    const start = new Date(today.getFullYear(), today.getMonth(), 1)
    return txDate >= start
  }
  if (range === 'last_month') {
    const start = new Date(today.getFullYear(), today.getMonth() - 1, 1)
    const end = new Date(today.getFullYear(), today.getMonth(), 0, 23, 59, 59, 999)
    return txDate >= start && txDate <= end
  }
  if (range === 'custom') {
    /* The picked days are LOCAL days. new Date('2026-09-01') is UTC
       midnight, which west of Greenwich is still the 31st. */
    if (customFrom) {
      const from = new Date(`${customFrom}T00:00:00`)
      if (txDate < from) return false
    }
    if (customTo) {
      const to = new Date(`${customTo}T23:59:59.999`)
      if (txDate > to) return false
    }
    return true
  }
  return true
}

// ── Grouping ───────────────────────────────────────────────────────────────────

/**
 * One bucket per calendar day, in the reader's own timezone.
 *
 * The key was `tx.date.slice(0, 10)`, which is the UTC date. A transaction at
 * 07:55 in Manila is 23:55 the previous day in UTC, so it grouped under
 * yesterday and the heading said so - while a transaction logged an hour
 * later, whose UTC date happens to agree, sat correctly under Today. Two rows
 * from the same morning, filed a day apart.
 *
 * fmtGroupDate already reads the key as local midnight, so it was only ever
 * the key that was on the wrong clock.
 */
export function groupByDate<T extends { date?: string | null }>(txs: T[]): Array<{ date: string; txs: T[] }> {
  const map = new Map<string, T[]>()
  txs.forEach(tx => {
    const key = isoToDateInput(tx.date) || 'unknown'
    if (!map.has(key)) map.set(key, [])
    map.get(key)!.push(tx)
  })
  return Array.from(map.entries())
    .sort(([a], [b]) => b.localeCompare(a))
    .map(([date, txs]) => ({ date, txs }))
}

// ── Constants ──────────────────────────────────────────────────────────────────

export const PAGE_SIZE = 50

/** Categories the app files its own rows under - features/recap/lib/recap.ts has the same four.
 *  A loan's interest is one: refiled, it would no longer be found as its
 *  payment's other half (features/accounts/lib/loans.ts loanPairOf). */
const MACHINE_CATEGORIES = new Set<string | null | undefined>([
  'Transfer Fee',
  'Debt Payment',
  'Debt Collection',
  LOAN_INTEREST,
])

/**
 * Whether a row's category can be changed from the list with one tap.
 *
 * Money that came or went, filed by you. Not a transfer, which has no
 * category. Not a refund, which follows the purchase it refunds - filed
 * elsewhere it would take money back off a category it never came out of.
 * And not a row the app wrote for itself - a transfer's fee, a debt paid or
 * collected, a balance corrected by hand - whose category is what it is.
 */
export function canRecategorize(tx: Partial<Transaction> | null | undefined) {
  return (
    (tx?.type === 'expense' || tx?.type === 'inflow') &&
    !tx.refundOf &&
    !tx.settles &&
    !MACHINE_CATEGORIES.has(tx.category) &&
    !isAdjustment(tx)
  )
}

export const TYPE_OPTS = [
  { value: 'all', label: 'All' },
  { value: 'expense', label: 'Expense' },
  { value: 'inflow', label: 'Income' },
  { value: 'transfer', label: 'Transfer' },
]

export const DATE_OPTS = [
  { value: 'all', label: 'All time' },
  { value: 'week', label: 'This week' },
  { value: 'month', label: 'This month' },
  { value: 'last_month', label: 'Last month' },
  { value: 'custom', label: 'Custom…' },
]

/**
 * Sign, colour and the figure to print, for one row.
 *
 * The magnitude matters: a refund is stored at -500 so every sum-by-category
 * in the app stays right about it without being told refunds exist (see
 * features/transactions/lib/txMoney.ts). Printing sign + amount straight would give a double
 * negative, so callers get an already-absolute number to format.
 */
export function txRowTone(tx: Partial<Transaction> | null | undefined, ctx?: { account?: string | null }) {
  const { sign, magnitude, tone, currency } = amountDisplay(tx, ctx)
  return { sign, magnitude, currency, cls: TONE_CLASS[tone as keyof typeof TONE_CLASS] }
}
