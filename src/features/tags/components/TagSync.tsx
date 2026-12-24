import { useEffect } from 'react'

import { settleLimits } from '@/db/tags'
import { useSyncState } from '@/shared/hooks/useSyncState'
import { useTable } from '@/shared/hooks/useTable'

/**
 * Keeps each entry's "outside the monthly limits" mark in step with its trips.
 * Renders nothing.
 *
 * The mark is written with the tag, so it is only ever wrong when two devices
 * each did half: a trip added on the laptop while the phone, offline, was
 * tagging with it. Whichever has both puts it right.
 *
 * Not before the first sync of the session: putting a mark right stamps the
 * row, and a row this device has not caught up on would then win over the
 * newer copy.
 */
export default function TagSync() {
  const trips = useTable('trips')
  const transactions = useTable('transactions')
  const { caughtUp, syncing } = useSyncState()
  const ready = caughtUp && !syncing && !!trips && !!transactions?.some(t => t.tags?.length)

  useEffect(() => {
    if (!ready) return
    const t = setTimeout(() => {
      settleLimits().catch(e => console.warn('[tags] settle:', e?.message ?? e))
    }, 3000)
    return () => clearTimeout(t)
  }, [ready, trips, transactions])

  return null
}
