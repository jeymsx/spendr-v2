import { useMemo } from 'react'

import db from '@/db/db'
import { budgetDay } from '@/features/budget/lib/budgetDay'
import { toSpend } from '@/features/insights/lib/safeWords'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { buildForecast } from '@/features/insights/lib/forecast'
import type { ToSpend } from '@/features/insights/lib/safeWords'

/**
 * Safe to spend for a forecast already worked out: the lower of what the
 * money allows and what the budget leaves, and which one it is.
 *
 * Null until the budget has loaded too, so the figure never shows the higher
 * of the two first and then drops.
 */
export default function useToSpend(forecast: ReturnType<typeof buildForecast> | null | undefined): ToSpend | null {
  const categories = useLiveQuery(() => db.categories.toArray(), [], undefined)
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], undefined)
  const rollover = useLiveQuery(async () => !!(await db.meta.get('budgetRollover'))?.value, [], undefined)
  const ready = categories !== undefined && transactions !== undefined && rollover !== undefined
  const budget = useMemo(
    () => (ready ? budgetDay({ categories, transactions, globalRollover: rollover }) : null),
    [ready, categories, transactions, rollover],
  )
  return useMemo(() => (forecast && ready ? toSpend(forecast, budget) : null), [forecast, ready, budget])
}
