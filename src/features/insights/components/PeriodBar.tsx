import { MONTHS_SHORT, RANGES, monthOfPeriod, usePeriod } from '@/features/insights/lib/period'
import { monthKeyOf, addMonths, parseMonth } from '@/features/recap/lib/recap'
import { IconChevronLeft, IconChevronRight } from '@/shared/components/Icons'
import RangePills from '@/shared/ui/RangePills'

/**
 * The period controls, on the overview and on every page it opens: the
 * range chips, and for 1M the month with its arrows. Both write to the one
 * store in period.ts, so whichever page moves them, the others follow.
 */

/** 14px drawn, 44px touched. */
const STEP =
  'relative hit-slop press press-icon p-1 text-slate-400 dark:text-slate-500 active:text-slate-700 dark:active:text-slate-200 disabled:opacity-40'

export interface MonthNavProps {
  /** "2026-08" */
  month: string
  onMonth: (month: string | null) => void
  className?: string
}

export function MonthNav({ month, onMonth, className = '' }: MonthNavProps) {
  const current = monthKeyOf(new Date())
  const isCurrent = month >= current
  const { year, month: m } = parseMonth(month)
  return (
    <div className={`flex items-center justify-center gap-3 ${className}`}>
      <button type="button" onClick={() => onMonth(addMonths(month, -1))} aria-label="Previous month" className={STEP}>
        <IconChevronLeft size={14} strokeWidth="2.5" />
      </button>
      {/* Dims under the finger only when it does something: on this month it is a label. */}
      <button
        type="button"
        onClick={() => !isCurrent && onMonth(null)}
        className={`relative hit-slop [--hit-x:-2px] press press-fade flex items-center gap-1.5 ${isCurrent ? '' : 'active:opacity-60'}`}
        aria-label={isCurrent ? `${MONTHS_SHORT[m]} ${year}` : `${MONTHS_SHORT[m]} ${year}, back to this month`}
      >
        <span className="text-13 font-semibold text-slate-600 dark:text-slate-300">
          {MONTHS_SHORT[m]} {year}
        </span>
        {!isCurrent && (
          <span className="text-10 font-bold px-1.5 py-0.5 rounded-full bg-primary/10 text-primary">Now</span>
        )}
      </button>
      <button
        type="button"
        onClick={() => onMonth(addMonths(month, 1))}
        disabled={isCurrent}
        aria-label="Next month"
        className={STEP}
      >
        <IconChevronRight size={14} strokeWidth="2.5" />
      </button>
    </div>
  )
}

export interface PeriodControlsProps {
  className?: string
}

/**
 * The same two controls for a page opened from the overview: the chips
 * centred under its title, and the month under them.
 */
export function PeriodControls({ className = '' }: PeriodControlsProps) {
  const { period, setRange, setMonth } = usePeriod()
  return (
    <div className={`px-5 flex flex-col items-center gap-3 ${className}`}>
      <RangePills options={RANGES} value={period.range} onChange={setRange} />
      {period.range === '1m' && <MonthNav month={monthOfPeriod(period)} onMonth={setMonth} />}
    </div>
  )
}
