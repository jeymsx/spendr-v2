import { useMemo } from 'react'

import { toUpcomingItem } from '@/features/home/components/Upcoming'
import useForecast from '@/features/insights/hooks/useForecast'
import useToSpend from '@/features/insights/hooks/useToSpend'

import type { Account, Category } from '@/types'

/**
 * What lands next, soonest first - from the forecast, so this list and the
 * "Safe to spend" above it are one reading of the same walk.
 *
 * Everything the forecast lays out: bills and paydays from Recurring, card
 * statements (already counted, and listed as the reminder they are), loan
 * payments, and debts you owe with a date. It replaced a list built here
 * that used its own rule for a card's due date - not the one the bills page,
 * the reminders and the PDF use.
 *
 * Three. This sits above Recent, and Recent is what the home screen is for;
 * the whole list is a tap away on the Forecast page.
 * @param accounts Every account, or undefined while they load.
 * @param catMap Categories by name.
 */
export default function useHomeUpcoming(accounts: Account[] | undefined, catMap: Record<string, Category>) {
  const { forecast } = useForecast(30)
  const safe = useToSpend(forecast)
  const acctByName = useMemo(() => Object.fromEntries((accounts || []).map(a => [a.name, a])), [accounts])
  const upcomingItems = useMemo(
    () => (forecast ? forecast.events.slice(0, 3).map(e => toUpcomingItem(e, catMap, acctByName)) : []),
    [forecast, catMap, acctByName],
  )

  return { forecast, safe, upcomingItems }
}
