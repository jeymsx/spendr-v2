import { useMemo } from 'react'

import { tagTotals, tripBudget, tripFor, tripMoney, tripPhase } from '@/features/tags/lib/tags'
import { spendingRows } from '@/features/transactions/lib/installments'
import { scheduledCutoff } from '@/features/transactions/lib/scheduled'
import { useTable } from '@/shared/hooks/useTable'
import { toDateInput } from '@/shared/lib/txDate'

import type { TripMoney } from '@/features/tags/lib/tags'
import type { TripRow } from '@/types'

/** How long a trip stays among them after its last day: long enough to see how it went. */
const KEEP_DAYS = 30

export interface TripSummary {
  tag: string
  trip: TripRow
  net: number
  money: TripMoney | null
  phase: ReturnType<typeof tripPhase>
}

const ORDER = { on: 0, ahead: 1, open: 2, over: 3 }

/** The trips a budget page lists: what is on, then what is coming, then ones with no dates and ones just over. */
export function useTrips(): TripSummary[] {
  const trips = useTable('trips')
  const transactions = useTable('transactions')
  return useMemo(() => {
    if (!trips?.length || !transactions) return []
    const now = new Date()
    const today = toDateInput(now)
    const oldest = toDateInput(new Date(now.getFullYear(), now.getMonth(), now.getDate() - KEEP_DAYS))
    const cutoff = scheduledCutoff()
    const net = new Map(
      tagTotals(spendingRows(transactions).filter(t => (t.date ?? '') <= cutoff)).map(t => [t.tag, t.net]),
    )
    return trips
      .filter(t => tripFor(trips, t.tag) === t && !(t.end && t.end < oldest))
      .map(trip => {
        const spent = net.get(trip.tag) ?? 0
        return {
          tag: trip.tag,
          trip,
          net: spent,
          money: tripMoney(trip, tripBudget(trip), spent, today),
          phase: tripPhase(trip, today),
        }
      })
      .sort(
        (a, b) =>
          ORDER[a.phase] - ORDER[b.phase] ||
          (a.phase === 'over'
            ? (b.trip.end ?? '').localeCompare(a.trip.end ?? '')
            : (a.trip.start ?? '').localeCompare(b.trip.start ?? '')) ||
          a.tag.localeCompare(b.tag),
      )
  }, [trips, transactions])
}
