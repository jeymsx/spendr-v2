import { useEffect, useMemo, useState } from 'react'

import { preloadWrappedCard } from '@/features/recap/components/LazyWrappedCard'
import { useRecapMonth } from '@/features/recap/hooks/useRecapMonth'
import { useYearHasActivity } from '@/features/recap/hooks/useYearHasActivity'
import { addMonths, monthKeyOf, wrappedOnHome } from '@/features/recap/lib/recap'
import { yearWrappedOnHome } from '@/features/recap/lib/yearRecap'

/** Which Wrapped, if any, Home shows today. */
export default function useHomeWrapped() {
  /* The month just gone, as "August Wrapped", for the first days of the next
     one - above the budget, while it is news. After that it lives on
     Insights. Only last month, and only if it had something in it. */
  const [wrappedDays] = useState(() => wrappedOnHome())
  const lastMonth = useMemo(() => addMonths(monthKeyOf(new Date()), -1), [])
  const recapMonth = useRecapMonth(wrappedDays ? lastMonth : null)
  const wrappedMonth = wrappedDays && recapMonth === lastMonth ? recapMonth : null
  // Its code is fetched while the ledger is still being read, not after.
  useEffect(() => {
    if (wrappedDays) preloadWrappedCard()
  }, [wrappedDays])
  /* The first two weeks of January, the year takes December's place: one
     Wrapped on Home at a time, and the year is the bigger news. */
  const [yearDays] = useState(() => yearWrappedOnHome())
  const lastYear = new Date().getFullYear() - 1
  const yearReady = useYearHasActivity(yearDays ? lastYear : null) === true

  return { wrappedDays, recapMonth, wrappedMonth, lastYear, yearReady }
}
