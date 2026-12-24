import { useTables } from '@/shared/hooks/useTable'
import { localMonthStartIso, datedBetween } from '@/shared/lib/txDate'

/**
 * Whether anything was logged in a year, for the ways into its Wrapped: a
 * year with nothing in it has no story, so Home and Insights offer none.
 * Undefined while it is being read.
 */
export function useYearHasActivity(year: number | null): boolean | undefined {
  return useTables(
    ['transactions'],
    all => !!year && datedBetween(all, localMonthStartIso(year, 0), localMonthStartIso(year + 1, 0)).length > 0,
    [year],
  )
}
