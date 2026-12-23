import { useNavigate } from 'react-router-dom'

import { monthWord } from '@/shared/lib/months'
import Card from '@/shared/ui/Card'
import EmptyState from '@/shared/ui/EmptyState'
import SectionLabel from '@/shared/ui/SectionLabel'

import MonthList from './MonthList'

import type { useBillMonth } from '@/features/recurring/hooks/useBillMonth'
import type { DayMark } from '@/features/recurring/lib/billMonth'

interface MonthTabProps {
  cal: ReturnType<typeof useBillMonth>
  /** The card statements and loan payments, each with its own Pay button. */
  dueSections: React.ReactNode
}

/** Card statements and loans have their own rows above, with a way to pay them. */
const ownRow = (m: DayMark) => m.kind === 'card' || m.kind === 'loan'

/**
 * The Upcoming tab: the list for whatever the calendar is on. This month, what
 * is owed and what is still to come, with the first days of the next one after
 * it, so the 30th is not the end of the list. Another month, all of it. A day,
 * only that day.
 */
export default function MonthTab({ cal, dueSections }: MonthTabProps) {
  const navigate = useNavigate()
  const { month, now, day, clearDay } = cal
  const open = (m: DayMark) => navigate(m.rec ? `/recurring/${m.rec.id}` : `/accounts/${m.account?.id}`)
  const thisMonth = month === now && !day
  const list = thisMonth ? cal.list.filter(m => !ownRow(m)) : cal.list
  const soon = cal.soon.filter(m => !ownRow(m))
  const word = monthWord(month)

  return (
    <section className="mt-5">
      {thisMonth && dueSections}

      <SectionLabel
        inset="gutter"
        gap="tight"
        action={
          day ? (
            <button
              type="button"
              onClick={clearDay}
              className="press relative hit-slop text-12 font-semibold text-primary shrink-0"
            >
              Whole month
            </button>
          ) : null
        }
      >
        {day
          ? `${word} ${Number(day.slice(8))}`
          : month === now
            ? `Left in ${word}`
            : month > now
              ? `Due in ${word}`
              : `Paid in ${word}`}
      </SectionLabel>
      <div className="px-5">
        {list.length ? (
          <MonthList marks={list} onOpen={open} />
        ) : (
          <Card clip>
            <EmptyState
              size="sm"
              tone="good"
              art="allClear"
              title={month < now ? 'Nothing here' : 'All clear'}
              body={
                month < now
                  ? `No bill was marked paid in ${word}.`
                  : `Nothing ${month === now ? 'left' : 'due'} in ${word}.`
              }
            />
          </Card>
        )}
      </div>

      {soon.length > 0 && (
        <div className="mt-5">
          <SectionLabel inset="gutter" gap="tight">
            {`Early ${monthWord(soon[0].date.slice(0, 7))}`}
          </SectionLabel>
          <div className="px-5">
            <MonthList marks={soon} onOpen={open} />
          </div>
        </div>
      )}
    </section>
  )
}
