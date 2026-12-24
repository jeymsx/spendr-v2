import { addDays, isoDay } from '@/features/payday/lib/days'
import { mondayOf, spentOn, weekLook } from '@/features/week/lib/weekLook'
import { readTries, WEEK_TRIES_KEY } from '@/features/week/lib/weekTry'
import { useMeta, useTables } from '@/shared/hooks/useTable'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'

import type { WeekLook } from '@/features/week/lib/weekLook'
import type { WeekTry } from '@/features/week/lib/weekTry'

export interface Week {
  /** Null when its entries have gone since the bell mentioned it. */
  look: WeekLook | null
  /** The Monday of the week its idea is for. */
  next: string
  /** What was said to the idea; null while it is still a question. */
  answer: WeekTry['answer'] | null
  /** Whether that week is this one, so there is still something to try. */
  current: boolean
  /** What the idea's category has come to this week. */
  soFar: number
  currency: string
}

/** One week's summary, from the ledger as it is now. Undefined while it is read. */
export default function useWeek(week: Date | null): Week | undefined {
  const currency = useBaseCurrency()
  const stored = useMeta<unknown>(WEEK_TRIES_KEY)
  return useTables(
    ['transactions', 'categories', 'recurring', 'trips'],
    (transactions, categories, recurring, trips): Week | undefined => {
      if (!week || stored === undefined) return undefined
      const now = new Date()
      const tries = readTries(stored)
      const found = weekLook({ transactions, categories, recurring, trips, tries, week, currency, now })
      const nextWeek = addDays(mondayOf(week), 7)
      const next = isoDay(nextWeek)
      const said = tries.find(t => t.week === next && t.currency === currency)
      /* What was taken up stays as it was agreed to, though an entry changed
         since would suggest something else. */
      const look =
        found && said?.answer === 'yes' ? { ...found, idea: { category: said.category, limit: said.limit } } : found
      return {
        look,
        next,
        answer: said?.answer ?? null,
        current: next === isoDay(mondayOf(now)),
        soFar: look?.idea ? spentOn({ category: look.idea.category, transactions, recurring, week: nextWeek }) : 0,
        currency,
      }
    },
    [week, stored, currency],
  )
}
