import { AnimatePresence } from 'motion/react'

import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import MoneyField from '@/shared/ui/MoneyField'
import { PresenceItem } from '@/shared/ui/Presence'

/** The field under a list of choices, there only while "Another amount" is the one picked. */
export interface PlanAmountProps {
  shown: boolean
  value: string
  onChange: (v: string) => void
  currency?: string
  label: string
}

export default function PlanAmount({ shown, value, onChange, currency, label }: PlanAmountProps) {
  return (
    <AnimatePresence initial={false}>
      {shown && (
        <PresenceItem key="amount" appear="expand">
          <div className="pt-2 pb-1">
            <MoneyField
              /* It is here because it was just asked for. */
              autoFocus={!value}
              value={value}
              onChange={moneyChangeHandler(onChange, baseDecimals(currency))}
              currency={currency}
              aria-label={label}
            />
          </div>
        </PresenceItem>
      )}
    </AnimatePresence>
  )
}
