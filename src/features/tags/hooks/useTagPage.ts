import { useMemo } from 'react'

import {
  canTag,
  missedBy,
  spendByCategory,
  tagTotals,
  tripBudget,
  tripFor,
  tripMoney,
  tripPhase,
} from '@/features/tags/lib/tags'
import { foldPlans, spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { newestFirst, useTable, useTables } from '@/shared/hooks/useTable'
import { normalizeTag } from '@/shared/lib/tagWords'
import { toDateInput } from '@/shared/lib/txDate'

import type { Transaction } from '@/types'

/**
 * Everything a tag's page says, for both layouts: what carries it, what that
 * comes to, and how that stands against its budget and its dates.
 *
 * Up to today, as every spending figure is: an entry dated ahead is not money
 * spent yet.
 */
export function useTagPage(param: string) {
  const tag = normalizeTag(param)
  const all = useTables(['transactions'], rows => newestFirst(rows, 'date'))
  const trips = useTable('trips')
  const categories = useTable('categories')
  const accounts = useTable('accounts', [])
  const today = toDateInput(new Date())

  const upToNow = useMemo(() => {
    const cutoff = scheduledCutoff()
    return (all ?? []).filter(t => (t.date ?? '') <= cutoff)
  }, [all])
  const has = (t: Transaction) => !!t.tags?.includes(tag) && canTag(t)
  /** As the list draws them: a plan as its purchase, once. */
  const rows = useMemo(
    () =>
      foldPlans(
        upToNow.filter(t => !!t.tags?.includes(tag) && canTag(t)),
        upToNow,
      ),
    [upToNow, tag],
  )
  /** As the figures read them: a plan's whole price the day it was bought. */
  const spending = useMemo(() => spendingRows(upToNow), [upToNow])
  const mine = spending.filter(has)
  const total = tagTotals(mine).find(t => t.tag === tag) ?? { tag, net: 0, spent: 0, received: 0, count: 0 }
  const trip = tripFor(trips, tag)
  const budget = tripBudget(trip)
  const missed = useMemo(() => (trip ? missedBy(upToNow, trip) : []), [upToNow, trip])

  return {
    tag,
    today,
    loading: all === undefined || trips === undefined || categories === undefined,
    rows,
    total,
    byCategory: spendByCategory(mine),
    trip,
    budget,
    money: trip ? tripMoney(trip, budget, total.net, today) : null,
    phase: tripPhase(trip, today),
    missed,
    categories: categories ?? [],
    accounts: accounts ?? [],
    exists: !!trip || rows.length > 0,
  }
}

export type TagPageData = ReturnType<typeof useTagPage>
