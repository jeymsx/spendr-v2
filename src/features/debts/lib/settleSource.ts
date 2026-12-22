import { isSettled } from '@/features/logging/lib/people'

import type { Debt } from '@/types'

/**
 * The purchase, and the category, that settling these debts gives money back
 * to - when every open row being settled agrees on one.
 *
 * Every row, not every row that names one: a loan beside a shared dinner names
 * none, and leaving it out put the whole payment down as a refund of the
 * dinner. Rows owed the other way are not what is being settled.
 */
export function settleSource(rows: Debt[] | null | undefined, direction: Debt['type']) {
  const open = (rows ?? []).filter(d => d.type === direction && !isSettled(d))
  const agreed = <K extends 'sourceCategory' | 'sourceTxId'>(key: K) => {
    const first = open[0]?.[key]
    return first && open.every(d => d[key] === first) ? first : null
  }
  return { category: agreed('sourceCategory'), sourceTxId: agreed('sourceTxId') }
}
