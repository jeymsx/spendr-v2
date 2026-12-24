import { useNavigate } from 'react-router-dom'

import { fmt } from '@/shared/lib/money/money'
import { DEFAULT_ACCENT } from '@/shared/lib/tones'
import Card from '@/shared/ui/Card'
import ListRow from '@/shared/ui/ListRow'

import type { toUpcomingItem } from '@/features/home/components/Upcoming'

/** One event ahead, as Home's Next 30 days reads it too. */
type UpcomingItem = ReturnType<typeof toUpcomingItem>

const MONTH = new Intl.DateTimeFormat('en-PH', { month: 'short' })
const FULL = new Intl.DateTimeFormat('en-PH', { weekday: 'long', month: 'long', day: 'numeric' })

export interface ComingUpProps {
  /** Soonest first. */
  items: UpcomingItem[]
  currency: string
}

/**
 * Everything ahead, in one card, with the date standing at the left of each
 * row like a calendar's.
 *
 * Every day had its own heading, hairline and card, and most days hold one
 * thing: a bill took a third of a screen and said its date and its amount
 * twice. Here the dates make a column to run a thumb down, and a day with
 * several things says its date once.
 */
export default function ComingUp({ items, currency }: ComingUpProps) {
  const navigate = useNavigate()
  const today = new Date().toDateString()
  return (
    <Card clip className="mx-5">
      {items.map((item, i) => {
        const day = item.date.toDateString()
        // An overdue card has no room for both, and its quiet amount says the other half.
        const meta = item.late && !item.counted ? '' : item.meta
        const first = i === 0 || items[i - 1].date.toDateString() !== day
        return (
          <ListRow
            key={item.key}
            onClick={() => item.to && navigate(item.to)}
            tile={
              <span className="flex items-center gap-3">
                <span className="w-9 text-center">
                  <span className="sr-only">{FULL.format(item.date)}</span>
                  {first && (
                    <span aria-hidden="true">
                      <span className="block text-11 text-slate-500 dark:text-slate-400">
                        {day === today ? 'Today' : MONTH.format(item.date)}
                      </span>
                      <span className="block text-15 leading-tight font-semibold tabular-nums text-slate-900 dark:text-white">
                        {item.date.getDate()}
                      </span>
                    </span>
                  )}
                </span>
                {item.mark ? (
                  <span aria-hidden="true">{item.mark}</span>
                ) : (
                  <span
                    className="w-10 h-10 rounded-2xl flex items-center justify-center text-base"
                    style={{ backgroundColor: (item.color ?? DEFAULT_ACCENT) + '18' }}
                    aria-hidden="true"
                  >
                    {item.icon}
                  </span>
                )}
              </span>
            }
            title={item.name}
            cut="middle"
            sub={
              (item.status || meta) && (
                <>
                  {item.status && (
                    <span className={item.late ? 'text-red-500 dark:text-red-400 font-semibold' : ''}>
                      {item.status}
                    </span>
                  )}
                  {item.status && meta ? ' · ' : ''}
                  {meta}
                </>
              )
            }
            value={`${item.sign > 0 ? '+' : '−'}${fmt(item.amount, currency)}`}
            // What is already in the balance, a card's statement, is quieter: the line does not move for it.
            valueTone={!item.counted ? 'quiet' : item.sign > 0 ? 'in' : 'plain'}
            line={i < items.length - 1}
          />
        )
      })}
    </Card>
  )
}
