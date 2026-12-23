import db from '@/db/db'
import { wrappedYear, yearWrappedOnHome } from '@/features/recap/lib/yearRecap'
import { YEAR_SEEN_KEY } from '@/features/recap/lib/yearSeen'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import { useYearHasActivity } from './useYearHasActivity'

/**
 * Whether last year's Wrapped is out and this device has not said so yet:
 * the first two weeks of January, the days its card is on Home, for a year
 * with something in it. Undefined while the ledger is being read.
 *
 * Today is read on every render rather than once: an installed app is often
 * left open over New Year, and must not go on thinking it is December.
 */
export function useYearReady(): { year: number; due: boolean | undefined } {
  const now = new Date()
  const year = wrappedYear(now)
  const days = yearWrappedOnHome(now)
  const active = useYearHasActivity(days ? year : null)
  const seen = useLiveQuery(async () => (await db.meta.get(YEAR_SEEN_KEY)) ?? null, [], undefined)
  if (!days) return { year, due: false }
  if (active === undefined || seen === undefined) return { year, due: undefined }
  return { year, due: active && Number(seen?.value ?? 0) < year }
}
