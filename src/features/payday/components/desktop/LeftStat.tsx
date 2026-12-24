import { useState } from 'react'

import LeftBreakdown from '@/features/payday/components/LeftBreakdown'
import PlanSheet from '@/features/payday/components/plan/PlanSheet'
import usePlanLink from '@/features/payday/hooks/usePlanLink'
import { leftNote, leftWords } from '@/features/payday/lib/leftWords'
import Button from '@/shared/ui/Button'
import { Roll, Stat } from '@/shared/ui/desktop/Display'
import Popover from '@/shared/ui/desktop/Popover'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'

/**
 * Left to spend, on the computer: a figure like its neighbours, which opens
 * what it is made of and, from there, the plan.
 */
export interface LeftStatProps {
  l: LeftToSpend
  /** Which side of the tile the popover lines up with. */
  align?: 'start' | 'end'
}

export default function LeftStat({ l, align = 'start' }: LeftStatProps) {
  const [planOpen, setPlanOpen] = useState(false)
  usePlanLink(() => setPlanOpen(true))
  const words = leftWords(l)
  const note = leftNote(l)
  return (
    <>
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
        {close => (
          <div className="p-4 pt-4">
            <LeftBreakdown l={l} />
            <Button
              block
              className="mt-3"
              onClick={() => {
                close()
                setPlanOpen(true)
              }}
            >
              {l.period.planned ? 'Change the plan' : 'Plan this payday'}
            </Button>
          </div>
        )}
      </Popover>
      <PlanSheet open={planOpen} onClose={() => setPlanOpen(false)} />
    </>
  )
}
