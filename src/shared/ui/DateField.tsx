import { IconCalendar } from '@/shared/components/Icons'

import DateInput from './DateInput'
import { fieldFrame } from './Field'

export interface DateFieldProps {
  /** 'YYYY-MM-DD', or empty for none yet. */
  value: string
  onChange: (day: string) => void
  /** What the date is, for a screen reader. */
  label: string
  min?: string
  max?: string
  id?: string
  invalid?: boolean
  /** A date that can be left out: offers the way back to none. */
  clearable?: boolean
}

/**
 * A date in a form, written out: "Fri, Dec 18, 2026".
 *
 * A phone's own date input shows 12/18/2026 with a second little calendar
 * beside ours, and it was on four forms while two others wrote the day in
 * words. So the words are ours and the input lies unseen over the field: any
 * tap opens the phone's own picker, or the computer's calendar.
 */
export default function DateField({
  value,
  onChange,
  label,
  min,
  max,
  id,
  invalid = false,
  clearable = false,
}: DateFieldProps) {
  const words = value
    ? new Date(`${value}T00:00:00`).toLocaleDateString('en-PH', {
        weekday: 'short',
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      })
    : 'Pick a date'
  return (
    <div className={`relative ${fieldFrame(invalid)}`}>
      <span className="text-slate-400 dark:text-slate-500 shrink-0" aria-hidden="true">
        <IconCalendar />
      </span>
      <span
        className={`flex-1 min-w-0 truncate text-sm font-medium tabular-nums ${
          value ? 'text-slate-800 dark:text-white' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        {words}
      </span>
      {/* An iPhone's picker has no way back to nothing. */}
      {clearable && value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="relative z-10 hit-slop [--hit-y:-10px] [--hit-x:-6px] shrink-0 px-1 text-12 font-semibold text-slate-500 dark:text-slate-400
            press press-fade active:opacity-60"
        >
          Clear
        </button>
      )}
      <DateInput
        overlay
        id={id}
        value={value}
        min={min}
        max={max}
        onChange={e => {
          if (e.target.value || clearable) onChange(e.target.value)
        }}
        /* Chrome opens its calendar from the little icon alone, which is
           under here and unseen. */
        onClick={e => {
          try {
            e.currentTarget.showPicker?.()
          } catch {
            /* an older browser opens it by itself */
          }
        }}
        aria-label={label}
        className="absolute inset-0 w-full h-full opacity-0 cursor-pointer
          [color-scheme:light] dark:[color-scheme:dark]"
      />
    </div>
  )
}
