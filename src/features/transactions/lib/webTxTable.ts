import { isAdjustment } from '@/features/transactions/lib/flows'
import { isRefund, refundableAmount } from '@/features/transactions/lib/txMoney'

import type { LoanFolded } from '@/features/accounts/lib/loans'
import type { foldPlans } from '@/features/transactions/lib/installments'
import type { Transaction } from '@/types'

/**
 * The desktop Transactions table's own rules: the filters it keeps for the
 * tab, how it heads a day, and the figures beside the rows.
 */

export const FILTER_KEY = 'spendr-web-tx-filters'

export interface Filters {
  type: string
  range: string
  from: string
  to: string
  accounts: string[]
  category: string | null
  tag: string | null
}

/** A row as the table lists it: a plan as its purchase, a loan payment as one row. */
export type Row = LoanFolded<ReturnType<typeof foldPlans<Transaction>>[number]>

export const NO_FILTERS: Filters = {
  type: 'all',
  range: 'all',
  from: '',
  to: '',
  accounts: [],
  category: null,
  tag: null,
}

export function savedFilters(): Filters {
  try {
    const raw = sessionStorage.getItem(FILTER_KEY)
    if (raw) return { ...NO_FILTERS, ...JSON.parse(raw) }
  } catch {
    /* storage off */
  }
  return NO_FILTERS
}

/** `key` is 'YYYY-MM-DD'. */
export function dayLabel(key: string) {
  if (!key) return 'Unknown'
  const d = new Date(`${key}T00:00:00`)
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const yest = new Date(now)
  yest.setDate(now.getDate() - 1)
  const date = d.toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
  if (d.getTime() === now.getTime()) return `Today · ${date}`
  if (d.getTime() === yest.getTime()) return `Yesterday · ${date}`
  if (d > now) return `${date} · Upcoming`
  return date
}

/**
 * Whether a row can be refunded, by the phone's rule (components/
 * TxDetailSheet): an expense of its own - not a refund, not a correction -
 * with something of it still not come back.
 */
export function canRefundTx(tx: Transaction, all: Transaction[]) {
  return tx.type === 'expense' && !!tx.txId && !isRefund(tx) && !isAdjustment(tx) && refundableAmount(tx, all) > 0
}

/** Spending per day across the span the rows cover. */
export function avgPerDay(rows: Transaction[], spent: number) {
  if (!rows.length || !spent) return 0
  const dates = rows
    .map(t => t.date)
    .filter((d): d is string => Boolean(d))
    .sort()
  const first = new Date(dates[0])
  const last = new Date(Math.min(Date.now(), new Date(dates[dates.length - 1]).getTime()))
  const days = Math.max(1, Math.round((last.getTime() - first.getTime()) / 86400000) + 1)
  return spent / days
}
