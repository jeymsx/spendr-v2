import { isFlowRow } from '@/features/transactions/lib/flows'
import { useTables } from '@/shared/hooks/useTable'
import { localMonthStartIso, txMonthKey } from '@/shared/lib/txDate'

import type { Transaction } from '@/types'

/* Its own module, and a small one, because Home asks it on every load: kept
   in with the recap's inputs (recapData.ts), it brought all of them into
   Home's bundle as well. */

/** Money that came or went - what makes a month worth a recap. */
const isFlow = (t: Transaction) => isFlowRow(t)

/**
 * The month a recap can be offered for: `preferMonth` when that month is
 * over and has something in it, else the latest month that does.
 * `undefined` while it is being looked up, `null` when there is none yet.
 *
 * preferMonth: "2026-09"
 */
export function useRecapMonth(preferMonth: string | null = null): string | null | undefined {
  return useTables(['transactions'], rows => recapMonthFrom(rows, preferMonth), [preferMonth])
}

export function recapMonthFrom(
  rows: readonly Transaction[],
  preferMonth: string | null,
  now = new Date(),
): string | null {
  const thisMonth = localMonthStartIso(now.getFullYear(), now.getMonth())
  let last: string | null = null
  for (const t of rows) {
    if (!t.date || t.date >= thisMonth || !isFlow(t)) continue
    if (preferMonth && txMonthKey(t.date) === preferMonth) return preferMonth
    if (!last || t.date > last) last = t.date
  }
  return last ? txMonthKey(last) || null : null
}
