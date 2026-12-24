import { useState } from 'react'

import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler, numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import Button from '@/shared/ui/Button'
import Field from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import TextButton from '@/shared/ui/TextButton'

import type { PlanLine } from '@/features/payday/lib/paydayPlan'

/** One line of your own: what it is for, and how much. */
export interface PlanLineSheetProps {
  open: boolean
  onClose: () => void
  /** Null for a new one. */
  line: PlanLine | null
  onSave: (line: { name: string; amount: number }) => void
  onRemove: () => void
}

export default function PlanLineSheet({ open, onClose, line, onSave, onRemove }: PlanLineSheetProps) {
  const [name, setName] = useState(line?.name ?? '')
  const [typed, setTyped] = useState(line ? numToMoneyStr(line.amount) : '')
  const amount = parseMoney(typed)
  const ready = !!name.trim() && amount > 0
  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      title={line ? line.name : 'Another line'}
      titleAction={
        line && (
          <TextButton
            tone="danger"
            onClick={() => {
              onRemove()
              onClose()
            }}
          >
            Remove
          </TextButton>
        )
      }
      unsaved="typed"
      footer={
        <Button
          block
          disabled={!ready}
          onClick={() => {
            onSave({ name: name.trim(), amount })
            onClose()
          }}
        >
          {line ? 'Save' : 'Add it'}
        </Button>
      }
    >
      <Field
        label="What it is for"
        value={name}
        onChange={e => setName(e.target.value)}
        maxLength={60}
        placeholder="Groceries, fare, family"
        hint="Spending in a category of this name comes off it first."
      />
      <SectionLabel className="mt-4">Amount</SectionLabel>
      <MoneyField
        className="mb-1"
        value={typed}
        onChange={moneyChangeHandler(setTyped, baseDecimals())}
        aria-label="Amount for this line"
      />
    </Sheet>
  )
}
