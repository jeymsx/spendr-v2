import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'

import LeftBreakdown from './LeftBreakdown'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'

/** What left to spend is made of, on the phone, and the way to plan it. */
export interface LeftSheetProps {
  open: boolean
  onClose: () => void
  l: LeftToSpend
  onPlan: () => void
}

export default function LeftSheet({ open, onClose, l, onPlan }: LeftSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Left to spend"
      footer={
        <Button block onClick={onPlan}>
          {l.period.planned ? 'Change the plan' : 'Plan this payday'}
        </Button>
      }
    >
      <LeftBreakdown l={l} />
    </Sheet>
  )
}
