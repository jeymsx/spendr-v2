import { useState } from 'react'

import { monthOf, pickRange, rangeDays, rangeWords } from '@/shared/lib/months'
import { toDateInput } from '@/shared/lib/txDate'

import { cx } from './cx'
import MonthCalendar from './MonthCalendar'

import type { DayRange } from '@/shared/lib/months'

export interface RangeCalendarProps {
  value: DayRange
  onChange: (range: DayRange) => void
  className?: string
}

/** Any day can start or end a range, so every one is as strong as the next. */
const ANY = {}

/**
 * Two dates picked on one calendar: the first day, then the last.
 *
 * It was two date fields, each opening a calendar of its own, and nothing
 * showed the days between them. Here you see the stretch as you pick it, and
 * the line above says it in words.
 */
export default function RangeCalendar({ value, onChange, className = '' }: RangeCalendarProps) {
  const today = toDateInput(new Date())
  const [month, setMonth] = useState(() => monthOf(value.to || value.from || today))
  const words = rangeWords(value, today)
  const days = rangeDays(value)
  return (
    <div className={className}>
      <p className="flex items-center justify-between gap-3 min-h-7 px-1 text-13">
        <span className={cx('font-semibold', words ? 'text-slate-900 dark:text-white' : 'text-slate-500')}>
          {words ?? 'Pick the first day'}
        </span>
        <span className="text-slate-500 dark:text-slate-400">
          {value.from && !value.to ? 'Pick the last day' : days > 0 ? `${days} ${days === 1 ? 'day' : 'days'}` : ''}
        </span>
      </p>
      <MonthCalendar
        month={month}
        onMonth={setMonth}
        today={today}
        dayOf={() => ANY}
        onDay={day => onChange(pickRange(value, day))}
        range={value}
        height="h-[264px]"
      />
    </div>
  )
}
