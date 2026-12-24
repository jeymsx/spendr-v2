import { isLimitSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { roundMoney } from '@/shared/lib/money/currency'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput, txMonthKey } from '@/shared/lib/txDate'

import { isBudgeted } from './budgetLevels'
import { effectiveLimit, monthKey } from './rollover'

import type { Category, Transaction } from '@/types'

/** What the month's budget leaves for a day. */
export interface BudgetDay {
  /** What the limits have left; below zero once the month is past them. */
  left: number
  /** That over the days left, today included. Nothing once it is used up. */
  perDay: number
  /** The last day of the month. */
  until: Date
  /** Most of the spending is in a category with a limit, so the budget speaks for the whole of it. */
  covers: boolean
}

/** How far back "most of the spending" looks. */
const COVER_DAYS = 90

/**
 * What the budget leaves a day for the rest of the month: the Budget page's
 * "A day", for the screens that set it beside what the money allows
 * (features/insights/lib/safeWords.ts).
 *
 * `covers` is there because a limit on one category says nothing about the
 * rest. Someone with a ₱2,000 limit on coffee and none on anything else is not
 * down to ₱60 a day.
 *
 * Null with no limits set.
 */
export function budgetDay({
  categories,
  transactions,
  globalRollover = false,
  now = new Date(),
}: {
  categories: Category[]
  transactions: Transaction[]
  globalRollover?: boolean
  now?: Date
}): BudgetDay | null {
  const limited = categories.filter(isBudgeted)
  if (!limited.length) return null
  const names = new Set<string | null | undefined>(limited.map(c => c.name))
  const month = monthKey(now)
  const cutoff = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999).toISOString()
  const from = new Date(now.getFullYear(), now.getMonth(), now.getDate() - COVER_DAYS)
  const fromKey = isoToDateInput(from.toISOString())

  let spent = 0
  let inLimits = 0
  let all = 0
  for (const t of spendingRows(transactions)) {
    if (!isLimitSpend(t) || (t.date ?? '') > cutoff) continue
    const amount = txBase(t)
    const limit = names.has(t.category)
    if (limit && txMonthKey(t.date) === month) spent += amount
    if (isoToDateInput(t.date) < fromKey) continue
    all += amount
    if (limit) inLimits += amount
  }
  const budget = limited.reduce(
    (s, cat) => s + effectiveLimit({ cat, txs: transactions, month, globalDefault: globalRollover }).effective,
    0,
  )
  const until = new Date(now.getFullYear(), now.getMonth() + 1, 0)
  const left = roundMoney(budget - spent)
  return {
    left,
    perDay: left > 0 ? left / Math.max(1, until.getDate() - now.getDate() + 1) : 0,
    until,
    covers: all <= 0 || inLimits >= all / 2,
  }
}
