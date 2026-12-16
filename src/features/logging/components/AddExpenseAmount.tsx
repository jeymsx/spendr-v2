import ConversionChip from '@/shared/components/ConversionChip'
import { zeroAmount } from '@/shared/lib/money/money'
import { parseMoney } from '@/shared/lib/money/moneyInput'
import AmountInput from '@/shared/ui/AmountInput'

import type { Account } from '@/types'
import type { ChangeEventHandler, RefObject } from 'react'

export interface AddExpenseAmountProps {
  amountInputRef: RefObject<HTMLInputElement>
  amountStr: string
  onChange: ChangeEventHandler<HTMLInputElement>
  currency: Account['currency'] | undefined
  isInstallment: boolean
}

/** The expense form's big amount, and what it is in the ledger's currency. Part of ./AddExpense.tsx. */
export default function AddExpenseAmount({
  amountInputRef,
  amountStr,
  onChange,
  currency,
  isInstallment,
}: AddExpenseAmountProps) {
  return (
    <>
      {/* ── Amount ── */}
      <div className="flex flex-col items-center px-6 pt-12 pb-12 shrink-0">
        {/* The primitive, not a raw input, and the reason is the mark: it is
            glued to the first digit rather than sitting beside it, so a
            dollar expense reads "$40" while you type instead of a bare "40".
            See shared/ui/AmountInput.tsx - this is the `page` size. */}
        <AmountInput
          ref={amountInputRef}
          size="page"
          value={amountStr === '0' ? '' : amountStr}
          onChange={onChange}
          currency={currency}
          placeholder={zeroAmount(currency)}
          label="Amount"
        />
        {/* The big figure is plainly the amount; only an installment's needs
            saying, because it is the monthly part, not the price. */}
        {isInstallment && <p className="text-xs text-slate-400 dark:text-slate-500 mt-2 tracking-wide">Per month</p>}
        {/* What that is in the ledger's currency, and the rate it used.
            Renders nothing at all unless this account is held in another
            currency, which is every account for most people. */}
        <ConversionChip amount={parseMoney(amountStr)} currency={currency} className="mt-3" />
      </div>
    </>
  )
}
