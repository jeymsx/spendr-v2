import Sheet from '@/shared/ui/Sheet'

import LeftBreakdown from './LeftBreakdown'

import type { LeftToSpend } from '@/features/payday/lib/leftToSpend'

/** What left to spend is made of, on the phone. */
export interface LeftSheetProps {
  open: boolean
  onClose: () => void
  l: LeftToSpend
}

export default function LeftSheet({ open, onClose, l }: LeftSheetProps) {
  return (
    <Sheet open={open} onClose={onClose} title="Left to spend">
      <LeftBreakdown l={l} />
    </Sheet>
  )
}
