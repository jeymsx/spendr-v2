import { useState } from 'react'

import { plainMoney } from '@/features/payday/lib/leftWords'
import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler, numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'
import Button from '@/shared/ui/Button'
import MoneyField from '@/shared/ui/MoneyField'
import Sheet from '@/shared/ui/Sheet'

/** How much of this salary goes to savings. It is set aside in the number; the transfer is still theirs to make. */
export interface PlanSavingsSheetProps {
  open: boolean
  onClose: () => void
  savings: number
  /** Moved already since the pay came in. */
  saved: number
  onSavings: (savings: number) => void
}

export default function PlanSavingsSheet({ open, onClose, savings, saved, onSavings }: PlanSavingsSheetProps) {
  const [typed, setTyped] = useState(savings > 0 ? numToMoneyStr(savings) : '')
  return (
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      title="Savings"
      unsaved="typed"
      footer={
        <Button
          block
          onClick={() => {
            onSavings(parseMoney(typed))
            onClose()
          }}
        >
          {parseMoney(typed) > 0 ? `Set aside ${plainMoney(parseMoney(typed))}` : 'Save nothing this time'}
        </Button>
      }
    >
      <p className="mb-4 text-13 text-slate-600 dark:text-slate-300 text-pretty">
        {saved > 0.005
          ? `For this payday, with the ${plainMoney(saved)} already moved. Log a transfer when you move the rest.`
          : 'For this payday. Log a transfer when you move it, and it comes off here.'}
      </p>
      <MoneyField
        className="mb-1"
        value={typed}
        onChange={moneyChangeHandler(setTyped, baseDecimals())}
        aria-label="Savings for this payday"
      />
    </Sheet>
  )
}
