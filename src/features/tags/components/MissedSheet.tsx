import { useState } from 'react'

import { tagRows } from '@/features/tags/lib/tagRows'
import PickTick from '@/features/transactions/components/PickTick'
import { currencyOfTx } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { rangeWords } from '@/shared/lib/months'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import type { Transaction } from '@/types'

export interface MissedSheetProps {
  open: boolean
  onClose: () => void
  tag: string
  /** What was spent on its days without it (lib/tags.ts missedBy). */
  rows: Transaction[]
}

/**
 * What was logged on a trip's days before it had a tag, or without it. All
 * start picked, since most of a day away is the trip's: taking two out is less
 * work than putting nine in.
 */
export default function MissedSheet({ open, onClose, tag, rows }: MissedSheetProps) {
  const { showToast } = useToast()
  const [out, setOut] = useState<ReadonlySet<number>>(new Set())
  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) setOut(new Set())
  }
  const today = toDateInput(new Date())
  const dayOf = (t: Transaction) => {
    const day = isoToDateInput(t.date)
    return rangeWords({ from: day, to: day }, today)
  }
  const picked = rows.filter(t => !out.has(t.id!))
  const toggle = (id: number) =>
    setOut(was => {
      const next = new Set(was)
      if (!next.delete(id)) next.add(id)
      return next
    })

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Spent on those days"
      footer={
        <Button
          block
          disabled={!picked.length}
          onClick={() => {
            onClose()
            tagRows(showToast, picked, { add: [tag] })
          }}
        >
          Add {picked.length} to #{tag}
        </Button>
      }
    >
      <div className="pb-2">
        <SheetList>
          {rows.map((t, i) => (
            <ListRow
              key={t.id}
              tile={<PickTick on={!out.has(t.id!)} />}
              title={t.description || t.category}
              sub={[t.category, dayOf(t)].filter(Boolean).join(' · ')}
              value={fmt(t.amount, currencyOfTx(t))}
              line={i < rows.length - 1}
              aria-pressed={!out.has(t.id!)}
              onClick={() => toggle(t.id!)}
            />
          ))}
        </SheetList>
      </div>
    </Sheet>
  )
}
