import { inputClass } from '@/features/accounts/components/Shared'
import { rateLabel } from '@/features/accounts/lib/loans'
import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import Field from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'

export interface LoanStepProps {
  draft: NewAccountDraft
  set: (patch: Partial<NewAccountDraft>) => void
  loanRate: string
  loanMonthsLeft: number | null
}

/**
 * The new-account flow's loan step. Part of ../AccountNew.tsx.
 *
 * What the lender's statement shows: the monthly payment, the day it
 * is due, and how many are left. The rate is optional - left blank,
 * it is the one at which those payments clear what is owed.
 */
export function LoanStep({ draft, set, loanRate, loanMonthsLeft }: LoanStepProps) {
  return (
    <div className="px-5 mt-4 space-y-6">
      <div className="grid grid-cols-2 gap-3">
        <div>
          <SectionLabel>Monthly payment</SectionLabel>
          <MoneyField
            value={draft.minPayment === '0' ? '' : draft.minPayment}
            onChange={moneyChangeHandler(v => set({ minPayment: v }), baseDecimals(draft.currency))}
            currency={draft.currency}
          />
        </div>
        <div>
          <SectionLabel>Due day</SectionLabel>
          <input
            inputMode="numeric"
            value={draft.dueDay}
            onChange={e => set({ dueDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            placeholder="e.g. 15"
            className={inputClass()}
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <SectionLabel>Months left</SectionLabel>
          <input
            inputMode="numeric"
            value={draft.loanMonths}
            onChange={e => set({ loanMonths: e.target.value.replace(/\D/g, '').slice(0, 3) })}
            placeholder="e.g. 48"
            className={inputClass()}
          />
        </div>
        <div>
          <SectionLabel>Interest / mo</SectionLabel>
          <Field
            value={draft.interestRate}
            onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
              set({ interestRate: e.target.value.replace(/[^0-9.]/g, '') })
            }
            inputMode="decimal"
            placeholder={loanRate ? rateLabel(loanRate) : 'Optional'}
            right={<span className="text-sm">%</span>}
          />
        </div>
      </div>

      <p className="text-11 text-slate-500 dark:text-slate-400">
        {loanMonthsLeft != null && Number.isFinite(loanMonthsLeft)
          ? `About ${loanMonthsLeft} ${loanMonthsLeft === 1 ? 'payment' : 'payments'} left${loanRate ? ` at ${rateLabel(loanRate)}% a month` : ''}. Each payment you make is split: only the interest counts as spending.`
          : loanMonthsLeft === Infinity
            ? 'That payment does not cover the interest. Check the monthly payment or the rate.'
            : 'Leave the rate blank and it is worked out from the months left.'}
      </p>
    </div>
  )
}
