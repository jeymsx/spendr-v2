import { useMemo, useState } from 'react'

import { marksByDay, marksIn, monthFigure } from '@/features/recurring/lib/billMonth'
import { parseDateLocal } from '@/features/recurring/lib/recurring'
import { monthOf, shiftMonth } from '@/shared/lib/months'
import { toDateInput } from '@/shared/lib/txDate'

import type { BillMonthInput } from '@/features/recurring/lib/billMonth'

/** How far ahead the calendar can be turned. */
const MONTHS_AHEAD = 12
/** How far past today the list looks, into next month where it has to. */
const SOON_DAYS = 30

/**
 * The month the Recurring calendar is on, the day picked in it, and what the
 * figure and the list say for them. For both layouts.
 */
export function useBillMonth({ recurring, transactions, cardBills, loanDues }: Omit<BillMonthInput, 'today'>) {
  const today = toDateInput()
  const now = monthOf(today)
  const last = shiftMonth(now, MONTHS_AHEAD)
  const [month, setMonth] = useState(now)
  const [day, setDay] = useState<string | null>(null)

  const days = useMemo(
    () => marksByDay({ recurring, transactions, cardBills, loanDues, today }, last),
    [recurring, transactions, cardBills, loanDues, today, last],
  )
  // Back as far as there is something to see, and always the month just gone.
  const first = useMemo(() => {
    const oldest = [...days.keys()].reduce((a, b) => (a < b ? a : b), today)
    return [monthOf(oldest), shiftMonth(now, -1)].sort()[0]
  }, [days, today, now])

  const figure = useMemo(() => monthFigure(days, month, today), [days, month, today])

  /** What is under the calendar: the picked day, or the month, and what is close behind it. */
  const { list, soon } = useMemo(() => {
    if (day) return { list: days.get(day) ?? [], soon: [] }
    if (month !== now) return { list: marksIn(days, month), soon: [] }
    const end = parseDateLocal(today)!
    end.setDate(end.getDate() + SOON_DAYS)
    const until = toDateInput(end)
    const open = [...days.values()].flat().filter(m => m.state !== 'paid' && m.date <= until)
    return {
      list: open.filter(m => monthOf(m.date) <= now),
      soon: open.filter(m => monthOf(m.date) > now),
    }
  }, [days, day, month, now, today])

  return {
    today,
    now,
    month,
    first,
    last,
    day,
    days,
    figure,
    list,
    soon,
    /** Another month, from its start: a day picked in the last one is let go. */
    showMonth: (ym: string) => {
      setDay(null)
      setMonth(ym)
    },
    /** A day, or let it go when it is the one already picked. */
    pickDay: (date: string) => setDay(d => (d === date ? null : date)),
    clearDay: () => setDay(null),
  }
}
