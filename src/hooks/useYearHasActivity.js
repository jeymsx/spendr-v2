import db from '../db/db'
import { useLiveQuery } from './useLiveQuery'
import { localMonthStartIso } from '../utils/txDate'

/**
 * Whether anything was logged in a year, for the ways into its Wrapped: a
 * year with nothing in it has no story, so Home and Insights offer none.
 * Undefined while it is being read.
 *
 * @param {number|null} year
 * @returns {boolean|undefined}
 */
export function useYearHasActivity(year) {
  return useLiveQuery(async () => {
    if (!year) return false
    const n = await db.transactions.where('date')
      .between(localMonthStartIso(year, 0), localMonthStartIso(year + 1, 0), true, false)
      .count()
    return n > 0
  }, [year], undefined)
}
