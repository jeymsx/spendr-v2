import { figuresFor } from '@/features/payday/lib/leftWords'
import { dayName } from '@/shared/lib/dayWords'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import type { DueItem } from '@/features/payday/lib/leftToSpend'

/** What is behind the bills line. To read: a bill is changed on its own page, not in a plan. */
export interface PlanBillsSheetProps {
  open: boolean
  onClose: () => void
  title: string
  bills: DueItem[]
}

export default function PlanBillsSheet({ open, onClose, title, bills }: PlanBillsSheetProps) {
  const say = figuresFor(bills.map(b => b.amount))
  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      title={title}
      footer={
        <Button block variant="secondary" onClick={onClose}>
          Done
        </Button>
      }
    >
      <SheetList>
        {bills.map((b, i) => (
          <ListRow
            key={b.key}
            title={b.name}
            sub={b.overdue ? 'Overdue' : dayName(b.date)}
            value={say(b.amount)}
            line={i < bills.length - 1}
          />
        ))}
      </SheetList>
    </Sheet>
  )
}
