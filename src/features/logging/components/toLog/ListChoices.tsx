import Chip from '@/shared/ui/Chip'
import { chipLook } from '@/shared/ui/chipLook'
import DateInput from '@/shared/ui/DateInput'
import RowChevron from '@/shared/ui/RowChevron'

import { daysAgo, shortDay } from './days'

const LABEL = 'text-15 text-slate-600 dark:text-slate-300'
/** The label and its choices on one line, and the choices under it when there are too many for that. */
const LINE = 'flex flex-wrap items-center justify-between gap-x-3 gap-y-2.5 min-h-11'

export interface WhichDayProps {
  /** The days the note's title gives. None: today, yesterday, or another. */
  days: string[]
  day: string
  onDay: (day: string) => void
}

/** One question for the whole list: when it was, for whatever does not say. */
export function WhichDay({ days, day, onDay }: WhichDayProps) {
  const near = [daysAgo(0), daysAgo(1)]
  const other = days.length === 0 && !near.includes(day)
  return (
    <div className={LINE} role="group" aria-label="Which day?">
      <p className={LABEL}>Which day?</p>
      <div className="flex flex-wrap gap-2">
        {(days.length ? days : near).map(d => (
          <Chip key={d} on={d === day} onClick={() => onDay(d)}>
            {days.length ? shortDay(d) : d === near[0] ? 'Today' : 'Yesterday'}
          </Chip>
        ))}
        {!days.length && (
          <span className={chipLook(other)}>
            {other ? shortDay(day) : 'Other'}
            <DateInput
              overlay
              align="end"
              value={day}
              max={near[0]}
              onChange={e => {
                if (e.target.value) onDay(e.target.value)
              }}
              onClick={e => {
                try {
                  e.currentTarget.showPicker?.()
                } catch {
                  /* an older browser opens it by itself */
                }
              }}
              aria-label="Another day"
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer [color-scheme:light] dark:[color-scheme:dark]"
            />
          </span>
        )}
      </div>
    </div>
  )
}

/** And the account, for whatever names none. */
export function PaidFrom({ label, account, onPick }: { label: string; account: string | null; onPick: () => void }) {
  return (
    <button type="button" onClick={onPick} className={`${LINE} w-full text-left press press-fade`}>
      <span className={LABEL}>{label}</span>
      <span className="min-w-0 flex items-center gap-2">
        <span className={`truncate text-15 font-semibold ${account ? 'text-slate-900 dark:text-white' : 'accent-ink'}`}>
          {account ?? 'Choose'}
        </span>
        <RowChevron />
      </span>
    </button>
  )
}
