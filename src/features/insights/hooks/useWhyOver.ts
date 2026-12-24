import { useMemo } from 'react'

import { monthOfPeriod } from '@/features/insights/lib/period'
import { whyOver } from '@/features/insights/lib/whyOver'
import { useRollover, useTable } from '@/shared/hooks/useTable'

import type { Period } from '@/features/insights/lib/period'
import type { WhyOver } from '@/features/insights/lib/whyOver'

/** Why the month being looked at went over, or null when it did not, or when it is not a month. */
export default function useWhyOver(period: Period): WhyOver | null {
  const transactions = useTable('transactions')
  const categories = useTable('categories')
  const rollover = useRollover()
  const month = period.range === '1m' ? monthOfPeriod(period) : null
  return useMemo(
    () =>
      month && transactions && categories && rollover !== undefined
        ? whyOver({ transactions, categories, month, globalRollover: rollover })
        : null,
    [month, transactions, categories, rollover],
  )
}
