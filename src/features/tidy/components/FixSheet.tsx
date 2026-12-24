import { categoryWord, whyWords } from '@/features/tidy/lib/tidyWords'
import { TickMark } from '@/features/transactions/components/PickTick'
import { currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { rangeWords } from '@/shared/lib/months'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import type { Fix } from '@/features/tidy/lib/fixes'
import type { Transaction } from '@/types'

export interface FixSheetProps {
  open: boolean
  onClose: () => void
  /** Null once it has been dealt with; the sheet keeps showing the last of it on its way out. */
  fix: Fix | null
  isOn: (fix: Fix, id: number) => boolean
  onToggle: (fix: Fix, id: number) => void
  onLeave: (fix: Fix) => void
}

/** One name's entries that do not match the rest: which they are, a tick each, and the way to say they are fine. */
export default function FixSheet({ open, onClose, fix, isOn, onToggle, onLeave }: FixSheetProps) {
  const today = toDateInput(new Date())
  const dayOf = (t: Transaction) => {
    const day = isoToDateInput(t.date)
    return rangeWords({ from: day, to: day }, today)
  }
  return (
    <Sheet
      open={open}
      onClose={onClose}
      title={fix?.name}
      footer={
        fix && (
          <div className="sheet-foot-fill flex gap-2.5">
            <Button
              variant="secondary"
              className="flex-1"
              onClick={() => {
                onClose()
                onLeave(fix)
              }}
            >
              {fix.rows.length === 1 ? 'Leave it' : 'Leave these'}
            </Button>
            <Button className="flex-1" onClick={onClose}>
              Done
            </Button>
          </div>
        )
      }
    >
      {fix && (
        <div className="pb-2">
          <p className="mb-2 text-14 leading-snug text-slate-600 dark:text-slate-300 text-pretty">{whyWords(fix)}</p>
          <SheetList>
            {fix.rows.map((t, i) => {
              const on = isOn(fix, t.id!)
              return (
                <ListRow
                  key={t.id}
                  role="checkbox"
                  aria-checked={on}
                  title={fix.kind === 'name' ? t.description : dayOf(t)}
                  sub={[fix.kind === 'name' ? dayOf(t) : categoryWord(t.category ?? ''), t.account]
                    .filter(Boolean)
                    .join(' · ')}
                  value={fmt(t.amount, currencyOfTx(t))}
                  right={<TickMark on={on} />}
                  line={i < fix.rows.length - 1}
                  onClick={() => onToggle(fix, t.id!)}
                />
              )
            })}
          </SheetList>
        </div>
      )}
    </Sheet>
  )
}
