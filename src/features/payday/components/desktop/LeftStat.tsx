import LeftBreakdown from '@/features/payday/components/LeftBreakdown'
import { leftNote, leftWords } from '@/features/payday/lib/leftWords'
import { Roll, Stat } from '@/shared/ui/desktop/Display'
import Popover from '@/shared/ui/desktop/Popover'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'

/**
 * Left to spend, on the computer: a figure like its neighbours, which opens
 * what it is made of.
 */
export interface LeftStatProps {
  l: LeftToSpend
  /** Which side of the tile the popover lines up with. */
  align?: 'start' | 'end'
}

export default function LeftStat({ l, align = 'start' }: LeftStatProps) {
  const words = leftWords(l)
  const note = leftNote(l)
  return (
    <Popover
      align={align}
      width={400}
      label="Left to spend"
      trigger={
        <button type="button" className="d-stat-open min-w-0 text-left" aria-label={`Left to spend, ${note}`}>
          <Stat
            label="Left to spend"
            value={<Roll id="home:left" value={l.left} />}
            tone={words.short ? 'warn' : null}
            note={note}
            className="h-full"
          />
        </button>
      }
    >
      <div className="px-4 pt-4 pb-1">
        <LeftBreakdown l={l} />
      </div>
    </Popover>
  )
}
