import { useMemo } from 'react'

import { billCategories } from '@/features/budget/lib/billLimits'
import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit } from '@/features/budget/lib/rollover'
import { monthPrefix } from '@/features/home/components/Shared'
import { isLimitSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { txBase } from '@/shared/lib/money/fxContext'
import { txMonthKey } from '@/shared/lib/txDate'

import type { Category, Recurring, Transaction } from '@/types'

/**
 * This month's budget on Home: each category's limit and spending, and the
 * one figure for the whole month.
 * @param txAll Every transaction, or undefined while they load.
 * @param categories Every category.
 * @param rolloverDefault Whether a category with no opinion of its own carries over.
 * @param recurring The bills, to tell a limit that is there for one.
 */
export default function useHomeBudget(
  txAll: Transaction[] | undefined,
  categories: Category[] | undefined,
  rolloverDefault: boolean | undefined,
  recurring?: Recurring[],
) {
  const monthExpenses = useMemo(() => {
    const pfx = monthPrefix()
    const cutoff = scheduledCutoff()
    return spendingRows(txAll || []).filter(
      t => isLimitSpend(t) && txMonthKey(t.date) === pfx && (t.date ?? '') <= cutoff,
    )
  }, [txAll])

  /* Each category's limit IN FORCE this month, carry included - what the
     Budget page shows - so the card, the greeting hint and the page agree. It
     was the bare limit, so with rollover on a category could read "over" on
     Home against an allowance the page said was comfortable. Spending
     categories only: an inflow category's stray budget is not a limit. */
  const budgetCategories = useMemo(() => {
    const spentMap: Record<string, number> = {}
    monthExpenses.forEach(t => {
      spentMap[t.category as string] = (spentMap[t.category as string] ?? 0) + txBase(t)
    })
    const month = monthPrefix()
    const bills = billCategories(categories, recurring)
    return (categories || []).filter(isBudgeted).map(c => {
      const { effective } = effectiveLimit({
        cat: c,
        txs: txAll ?? [],
        month,
        globalDefault: !!rolloverDefault,
      })
      return { ...c, budget: effective, spent: spentMap[c.name] ?? 0, forBill: bills.has(c.name) }
    })
  }, [categories, monthExpenses, txAll, rolloverDefault, recurring])

  // One figure for the whole month, for the home card. The per-category
  // detail lives on /budget now rather than as eight chips here.
  const budgetTotals = useMemo(() => {
    const budget = budgetCategories.reduce((sum, c) => sum + (c.budget ?? 0), 0)
    const spent = budgetCategories.reduce((sum, c) => sum + (c.spent ?? 0), 0)
    return { budget, spent, pct: budget > 0 ? (spent / budget) * 100 : 0 }
  }, [budgetCategories])

  return { budgetCategories, budgetTotals }
}
