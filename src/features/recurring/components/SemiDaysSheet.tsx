import { useState } from 'react'

import { DEFAULT_SEMI_DAYS, semiDaysLabel, semiDaysOf } from '@/features/recurring/lib/recurring'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'

export interface SemiDaysSheetProps {
  open: boolean
  onClose: () => void
  /** The two days now set, or null for the 15th and the last day. */
  value: number[] | null
  onPick: (days: [number, number]) => void
}

/** 1 to 30, then the last day, stored as 31 (recurring.ts semiDaysOf). */
const DAYS = Array.from({ length: 31 }, (_, i) => i + 1)

/**
 * Which two days "twice a month" means.
 *
 * The Philippine payroll cut-offs, the 15th and the last day, are where it
 * starts, but plenty of pay lands on the 10th and the 25th, and a transfer
 * to savings follows whichever. So the frequency asks.
 *
 * A month's grid of days, and you tap two. A third tap replaces the older of
 * the two, so changing your mind is one tap rather than two. "Last day" is
 * its own cell rather than the 31st: a February has none, and what people
 * mean by it is the end of the month, whatever its length.
 */
export default function SemiDaysSheet({ open, onClose, value, onPick }: SemiDaysSheetProps) {
  const [picked, setPicked] = useState<number[]>(() => semiDaysOf(value))

  // Back to what is set each time it opens; the sheet stays mounted through its exit.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setPicked(semiDaysOf(value))
  }

  const tap = (day: number) => setPicked(p => (p.includes(day) ? p.filter(d => d !== day) : [...p, day].slice(-2)))

  const ready = picked.length === 2
  const isDefault = ready && semiDaysLabel(picked) === semiDaysLabel(DEFAULT_SEMI_DAYS)

  return (
    <Sheet
      open={open}
      onClose={onClose}
      ariaLabel="Twice a month on"
      footer={
        <Button block size="lg" disabled={!ready} onClick={() => onPick(semiDaysOf(picked))}>
          {ready ? `On the ${semiDaysLabel(picked)}` : 'Pick two days'}
        </Button>
      }
    >
      <div className="pb-1">
        <div className="text-center">
          <h3 className="text-17 font-semibold text-slate-900 dark:text-white">Which two days?</h3>
          <p className="mt-1 text-13 leading-snug text-slate-500 dark:text-slate-400">
            Last day is the end of each month, whatever its length.
          </p>
        </div>

        <div className="mt-5 grid grid-cols-7 gap-y-1 justify-items-center" role="group" aria-label="Days of the month">
          {DAYS.map(day => {
            const on = picked.includes(day)
            const last = day === 31
            return (
              // design-ok: a day of a month, drawn as MonthCalendar draws one.
              <button
                key={day}
                type="button"
                aria-pressed={on}
                data-semi-day={day}
                onClick={() => tap(day)}
                className={[
                  'h-10 rounded-full text-15 tabular-nums press press-chip',
                  'transition-colors duration-quick',
                  last ? 'col-span-5 justify-self-start px-4' : 'w-10',
                  on ? 'bg-primary text-on-primary font-semibold' : 'font-medium text-slate-800 dark:text-slate-100',
                ].join(' ')}
              >
                {last ? 'Last day' : day}
              </button>
            )
          })}
        </div>

        {/* The cut-offs, one tap away, for whoever picked something else
            first. Its row is kept when it is not needed, so the sheet does
            not change height under your thumb as you pick. */}
        <div className={`mt-4 flex justify-center transition-opacity duration-quick ${isDefault ? 'opacity-0' : ''}`}>
          <Button
            variant="quiet"
            size="xs"
            className="px-3"
            disabled={isDefault}
            aria-hidden={isDefault}
            tabIndex={isDefault ? -1 : undefined}
            onClick={() => setPicked([...DEFAULT_SEMI_DAYS])}
          >
            Use the 15th and last day
          </Button>
        </div>
      </div>
    </Sheet>
  )
}
