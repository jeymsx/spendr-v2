import { fmt } from '@/shared/lib/money/money'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import type { PayableMonth } from '@/features/accounts/lib/payFor'

/** "Due Feb 5", or nothing on a card with no due day. */
export const monthDue = (m: PayableMonth) =>
  m.due ? `Due ${m.due.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}` : undefined

export interface PayForSheetProps {
  open: boolean
  onClose: () => void
  months: PayableMonth[]
  currency?: string
  /** The txId picked; null for the card's bills as they come. */
  selected: string | null
  onSelect: (month: PayableMonth | null) => void
}

/**
 * What a card payment is for: the card's bills as they come, or one month of
 * an installment paid before it is billed.
 */
export default function PayForSheet({ open, onClose, months, currency, selected, onSelect }: PayForSheetProps) {
  const pick = (m: PayableMonth | null) => {
    onSelect(m)
    onClose()
  }
  return (
    <Sheet open={open} onClose={onClose} z={130} maxHeight="52dvh" title="Paying for">
      <SheetList>
        <ListRow
          onClick={() => pick(null)}
          picked={selected == null}
          title="The card’s bill"
          sub="The oldest one first"
          line
        />
        {months.map((m, i) => (
          <ListRow
            key={m.txId}
            onClick={() => pick(m)}
            picked={selected === m.txId}
            title={m.name}
            cut="middle"
            sub={monthDue(m)}
            value={fmt(m.amount, currency)}
            line={i < months.length - 1}
          />
        ))}
      </SheetList>
    </Sheet>
  )
}
