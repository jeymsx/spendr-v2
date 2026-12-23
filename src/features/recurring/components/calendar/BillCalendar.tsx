import { markWords } from '@/features/recurring/lib/billMonth'
import { IconCheck } from '@/shared/components/Icons'
import { cx } from '@/shared/ui/cx'
import MonthCalendar from '@/shared/ui/MonthCalendar'

import MarkIcon from './MarkIcon'

import type { DayMark } from '@/features/recurring/lib/billMonth'

export interface BillCalendarProps {
  /** The month shown, 'YYYY-MM', and the first and last there are. */
  month: string
  first: string
  last: string
  onMonth: (month: string) => void
  days: Map<string, DayMark[]>
  today: string
  day: string | null
  onDay: (date: string) => void
  className?: string
}

/** Everything on a day, for a screen reader, after its date: "Spotify, paid". */
const dayWords = (marks: DayMark[]) =>
  // The words for one still to come are its date, which has just been said.
  marks.map(m => `${m.name}, ${m.state === 'due' ? 'due' : markWords(m).text.toLowerCase()}`).join('. ')

const isLate = (m: DayMark) => markWords(m).tone === 'late'

/** On the logo's corner: a tick when the day is done, or how many things are on it. Red when one is late. */
function Badge({ marks }: { marks: DayMark[] }) {
  const paid = marks.every(m => m.state === 'paid')
  const late = marks.some(isLate)
  if (!paid && !late && marks.length < 2) return null
  return (
    <span
      className={cx(
        'absolute -right-1 -bottom-1 w-4 h-4 rounded-full flex items-center justify-center text-10 font-bold leading-none',
        paid
          ? 'bg-emerald-500 text-white'
          : late
            ? 'bg-red-500 text-white'
            : 'bg-slate-200 text-slate-700 dark:bg-slate-600 dark:text-white',
      )}
    >
      {paid ? <IconCheck size={9} strokeWidth="4" /> : marks.length > 1 ? marks.length : '!'}
    </span>
  )
}

/**
 * The month's bills: the app's one calendar (shared/ui/MonthCalendar), with
 * each bill's logo standing in for its day.
 *
 * A tick is a payment that was made, a red badge is one that is late.
 */
export default function BillCalendar({ days, day, ...calendar }: BillCalendarProps) {
  return (
    <MonthCalendar
      {...calendar}
      picked={day}
      height="h-[268px]"
      dayOf={date => {
        const marks = days.get(date)
        if (!marks) return null
        return {
          label: dayWords(marks),
          icon: (
            <span className="relative">
              {/* What is still open leads: a paid bill does not stand in for one that is not. */}
              <MarkIcon mark={marks.find(m => m.state !== 'paid') ?? marks[0]} size="day" />
              <Badge marks={marks} />
            </span>
          ),
        }
      }}
    />
  )
}
