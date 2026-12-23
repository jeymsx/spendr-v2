import { isBillRecurring, toMonthlyAmount } from '@/features/recurring/lib/recurring'

import { isBudgeted } from './budgetLevels'

import type { Category, Recurring } from '@/types'

/** How much of a limit its bills have to be for the limit to be there for them. */
const BILL_SHARE = 0.8

/**
 * The categories whose limit is there for a bill: rent with a limit of the
 * rent.
 *
 * Paying one uses the whole limit in a day, and that is the budget working.
 * It was amber, with a "!" and a line in the bell, for being paid in full,
 * every month from the day it was paid. "Near" is a warning about what comes
 * next, and nothing comes next here; over is still over.
 *
 * Told from Recurring: the category's active bills, by the month, come to at
 * least four-fifths of its limit. A streaming plan filed under Food does not
 * make Food a bill.
 */
export function billCategories(
  categories: Array<Pick<Category, 'name' | 'type' | 'budget'>> | null | undefined,
  recurring: Array<Pick<Recurring, 'type' | 'active' | 'category' | 'amount' | 'frequency'>> | null | undefined,
): Set<string> {
  const byCat = new Map<string, number>()
  for (const r of recurring ?? []) {
    if (!r || r.active === false || !r.category || !isBillRecurring(r)) continue
    byCat.set(r.category, (byCat.get(r.category) ?? 0) + toMonthlyAmount(r.amount, r.frequency ?? 'monthly'))
  }
  return new Set(
    (categories ?? [])
      .filter(c => isBudgeted(c) && (byCat.get(c.name) ?? 0) >= (c.budget ?? 0) * BILL_SHARE)
      .map(c => c.name),
  )
}
