import { useMemo, useState } from 'react'

import { sameTags, tagsOn } from '@/features/tags/lib/tags'
import { useTable } from '@/shared/hooks/useTable'

import type { Transaction } from '@/types'

/**
 * The tags on the entry being written.
 *
 * Until you choose, a new expense has the tag of the trip its date falls in,
 * and follows the date when that moves. The first time you add one or take one
 * off, the choice is yours and the date stops deciding.
 *
 * Money in starts with none: pay that lands while you are away is not the
 * trip's.
 *
 * @param day  the entry's date, 'YYYY-MM-DD'
 */
export function useEntryTags({
  day,
  type,
  editTx = null,
}: {
  day: string
  type: 'expense' | 'inflow'
  /** The row being edited: it starts with its own, never the date's. */
  editTx?: Transaction | null
}) {
  const trips = useTable('trips')
  const [chosen, setChosen] = useState<string[] | null>(() => (editTx ? (editTx.tags ?? []) : null))
  const auto = useMemo(() => (type === 'expense' ? tagsOn(trips, day) : []), [trips, day, type])
  return {
    tags: chosen ?? auto,
    setTags: setChosen as (tags: string[]) => void,
    /** Back to what the date says: a quick log or a template starts the form over. */
    clearTags: () => setChosen(null),
    /** Whether leaving now would lose a choice. */
    changed: editTx ? !sameTags(chosen, editTx.tags) : !!chosen?.length,
  }
}
