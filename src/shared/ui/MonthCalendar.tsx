import { useState } from 'react'

import { IconChevronLeft, IconChevronRight } from '@/shared/components/Icons'
import { monthOf, monthWeeks, monthWord, shiftMonth } from '@/shared/lib/months'

import { cx } from './cx'
import IconButton from './IconButton'

import type { DayRange } from '@/shared/lib/months'

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S']

/** What a day has on it. None of this, and the day is quiet and does nothing. */
export interface CalendarDay {
  /** What a screen reader hears after the date: "Spotify, paid". */
  label?: string
  /** Under the number: a dot. */
  mark?: React.ReactNode
  /** In the number's place: a bill's logo, 32px and round. */
  icon?: React.ReactNode
  /** Something here is overdue: the number is red. */
  late?: boolean
}

export interface MonthCalendarProps {
  /** 'YYYY-MM', and the first and last months the arrows reach. */
  month: string
  first?: string
  last?: string
  onMonth: (month: string) => void
  /** 'YYYY-MM-DD'. */
  today: string
  dayOf: (date: string) => CalendarDay | null
  onDay: (date: string) => void
  picked?: string | null
  /** Picking a stretch of days instead of one: its ends are filled, with a band between them. */
  range?: DayRange
  /** Under every number, so the numbers of a week stay on one line. A mark's height, as a class. */
  markRoom?: string
  /** The grid's height, as a class. Five weeks or six share it. */
  height?: string
  className?: string
}

/**
 * A month of days: Transactions' calendar, Recurring's, and the filter's
 * custom range.
 *
 * ── No lines ──
 *
 * A calendar is already a grid. Ruling the head off from the weekdays and the
 * weekdays from the days, all in a box, drew the grid a second time. The
 * numbers line themselves up, so nothing here is drawn but them.
 *
 * ── The state is on the number ──
 *
 * One disc, behind the number: filled when it is the day picked, tinted when
 * it is today, and a band runs through it across a range. Then two strengths
 * of number: a day with something on it, and one without, which cannot be
 * pressed. The days either side of the month are fainter still, and only keep
 * the weeks whole.
 *
 * ── One thing in a cell ──
 *
 * A day with a picture shows the picture instead of its number: both, one
 * over the other, made every busy day two rows tall and the grid read as a
 * stack. The numbers around it say which day it is, and pressing it does too.
 * It sits on the same disc, which shows round its edge.
 *
 * Five weeks or six, the grid is one height, so what is under it stays put
 * from month to month.
 */
export default function MonthCalendar({
  month,
  first,
  last,
  onMonth,
  today,
  dayOf,
  onDay,
  picked = null,
  range,
  markRoom,
  height = 'h-[288px]',
  className = '',
}: MonthCalendarProps) {
  // The fade is for a month that changed, not for the page opening.
  const [turned, setTurned] = useState(false)
  const show = (ym: string) => {
    setTurned(true)
    onMonth(ym)
  }
  const now = monthOf(today)
  const end = range?.to || range?.from

  return (
    <div className={className} data-month={month}>
      <div className="grid grid-cols-7 items-center h-11">
        <IconButton
          label="Previous month"
          variant="plain"
          size="sm"
          className="justify-self-center"
          disabled={!!first && month <= first}
          onClick={() => show(shiftMonth(month, -1))}
        >
          <IconChevronLeft size={16} strokeWidth="2.25" />
        </IconButton>
        <button
          type="button"
          disabled={month === now}
          onClick={() => show(now)}
          className="press press-fade col-span-5 justify-self-center h-9"
        >
          {/* The pill hangs off the title, so the title stays centred when it comes. */}
          <span className="relative text-15 font-semibold text-slate-900 dark:text-white" aria-live="polite">
            {monthWord(month)} {month.slice(0, 4)}
            {month !== now && (
              <span className="absolute left-full top-1/2 -translate-y-1/2 ml-2 text-11 font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                Now
              </span>
            )}
          </span>
        </button>
        <IconButton
          label="Next month"
          variant="plain"
          size="sm"
          className="justify-self-center"
          disabled={!!last && month >= last}
          onClick={() => show(shiftMonth(month, 1))}
        >
          <IconChevronRight size={16} strokeWidth="2.25" />
        </IconButton>
      </div>

      <div className="grid grid-cols-7" aria-hidden="true">
        {WEEKDAYS.map((d, i) => (
          <span key={i} className="h-7 text-center text-11 leading-7 font-medium text-slate-400 dark:text-slate-500">
            {d}
          </span>
        ))}
      </div>

      <div key={month} className={cx('flex flex-col', height, turned && 'swap-in')}>
        {monthWeeks(month).map(week => (
          <div key={week[0].date} className="flex-1 min-h-0 grid grid-cols-7">
            {week.map(({ date, day, inMonth }, i) => {
              const it = inMonth ? dayOf(date) : null
              const isToday = inMonth && date === today
              const edge = !!range && (date === range.from || date === end)
              const inside = !!range?.from && !!end && date >= range.from && date <= end
              const on = inMonth && (edge || picked === date)
              const number = (
                <span className="relative w-full flex justify-center">
                  {inside && range.from !== end && (
                    <span
                      aria-hidden="true"
                      className={cx(
                        'absolute inset-y-0 bg-primary/10 dark:bg-primary/[0.18]',
                        date === range.from ? 'left-1/2' : i === 0 ? 'left-0 rounded-l-full' : 'left-0',
                        date === end ? 'right-1/2' : i === 6 ? 'right-0 rounded-r-full' : 'right-0',
                      )}
                    />
                  )}
                  <span
                    className={cx(
                      'relative rounded-full flex items-center justify-center leading-none tabular-nums',
                      markRoom ? 'w-7 h-7 text-14' : 'w-10 h-10 text-15',
                      on
                        ? 'bg-primary text-on-primary font-semibold'
                        : isToday
                          ? cx(
                              'text-primary font-bold',
                              it?.icon ? 'bg-primary/30' : 'bg-primary/10 dark:bg-primary/[0.16]',
                            )
                          : !inMonth
                            ? 'text-slate-300 dark:text-slate-700'
                            : it?.late
                              ? 'font-semibold text-red-500 dark:text-red-400'
                              : it
                                ? 'font-medium text-slate-900 dark:text-slate-100'
                                : 'text-slate-400 dark:text-slate-500',
                      it && !on && 'group-hover:bg-slate-100 dark:group-hover:bg-white/[0.07]',
                    )}
                  >
                    {it?.icon ?? day}
                  </span>
                </span>
              )
              const cell = 'flex flex-col items-center justify-center gap-0.5 min-w-0'
              const under = markRoom && (
                <span className={cx('flex items-center justify-center', markRoom)} aria-hidden="true">
                  {it?.mark}
                </span>
              )
              if (!it)
                return (
                  <span key={date} className={cell} aria-hidden={inMonth ? undefined : true}>
                    {number}
                    {under}
                  </span>
                )
              return (
                <button
                  key={date}
                  type="button"
                  data-day={date}
                  aria-label={`${monthWord(monthOf(date))} ${day}${it.label ? `: ${it.label}` : ''}`}
                  aria-pressed={on || (inside && !!range)}
                  onClick={() => onDay(date)}
                  className={cx('group press', range ? 'press-fade' : 'press-icon', cell)}
                >
                  {number}
                  {under}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
