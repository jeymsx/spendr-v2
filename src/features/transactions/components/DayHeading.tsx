import { dayTotalWords } from '@/features/transactions/lib/dayTotals'
import Divider from '@/shared/ui/Divider'

import type { RowTotals } from '@/features/transactions/lib/dayTotals'

/** "Today", "Yesterday", "Tue, Dec 15", with the year when it is not this one. */
function dayWords(key: string) {
  const d = new Date(`${key}T00:00:00`)
  if (Number.isNaN(d.getTime())) return 'Unknown'
  const now = new Date()
  now.setHours(0, 0, 0, 0)
  const yest = new Date(now)
  yest.setDate(now.getDate() - 1)
  if (d.getTime() === now.getTime()) return 'Today'
  if (d.getTime() === yest.getTime()) return 'Yesterday'
  return d.toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

export interface DayHeadingProps {
  /** 'YYYY-MM-DD'. */
  date: string
  /** What the day's rows spent and brought in (transactions/lib/dayTotals). */
  totals?: RowTotals | null
}

/**
 * A day over its rows: which one, a hairline, and what it came to.
 *
 * It ended in "2 txns", a count of the rows you could already see. What they
 * add up to is the sum the list left for you to do, and what the computer's
 * list has always put here. Nothing on a day that only moved money between
 * your own accounts.
 */
export default function DayHeading({ date, totals = null }: DayHeadingProps) {
  const words = dayTotalWords(totals)
  return (
    <div className="flex items-center gap-3 px-5 py-2">
      <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 whitespace-nowrap">
        {dayWords(date)}
      </span>
      <Divider className="flex-1" />
      {(words.out || words.in) && (
        <span className="shrink-0 flex items-baseline gap-2 text-11 text-slate-500 dark:text-slate-400 tabular-nums">
          {words.out && (
            <span>
              <span className="sr-only">Spent </span>
              {words.out}
            </span>
          )}
          {words.in && (
            <span>
              <span className="sr-only">Came in </span>
              {words.in}
            </span>
          )}
        </span>
      )}
    </div>
  )
}
