import { useMemo } from 'react'

import { tagChoices } from '@/features/tags/lib/tags'
import { useTable } from '@/shared/hooks/useTable'

import type { TagChoice } from '@/features/tags/lib/tags'

/**
 * The tags to choose from on a day, the ones whose dates are on first.
 *
 * @param day    'YYYY-MM-DD'
 * @param query  what has been typed; null when nothing is asked for, so a form nobody is tagging in works nothing out
 */
export function useTagChoices(day: string, query: string | null = ''): TagChoice[] {
  const transactions = useTable('transactions')
  const trips = useTable('trips')
  return useMemo(
    () => (query === null ? [] : tagChoices({ transactions, trips, day, query })),
    [transactions, trips, day, query],
  )
}
