import { inputClass } from '@/features/accounts/components/Shared'
import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { NewAccountDraft } from '@/features/accounts/components/NewCardStyleStep'

export interface CreditStepProps {
  draft: NewAccountDraft
  set: (patch: Partial<NewAccountDraft>) => void
}

/** The new-account flow's credit step: a card's limit and statement days. Part of ../AccountNew.tsx. */
export function CreditStep({ draft, set }: CreditStepProps) {
  return (
    <div className="px-5 mt-4 space-y-6">
      <div>
        <SectionLabel>Credit limit</SectionLabel>
        <MoneyField
          value={draft.creditLimit}
          onChange={moneyChangeHandler(v => set({ creditLimit: v }))}
        />
      </div>

      {/* What the card already owes, if anything. It is the card's first
          entry rather than a balance: see createCard. Blank is a new card. */}
      <div>
        <SectionLabel hint="What the card already owes. Leave it blank for a new card.">Amount owed now</SectionLabel>
        <MoneyField
          value={draft.owedNow}
          onChange={moneyChangeHandler(v => set({ owedNow: v }), baseDecimals(draft.currency))}
          currency={draft.currency}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <SectionLabel hint="Day a new statement starts.">Cutoff day</SectionLabel>
          <input
            inputMode="numeric"
            value={draft.cutoffDay}
            onChange={e => set({ cutoffDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            placeholder="e.g. 26"
            className={inputClass()}
          />
        </div>
        <div>
          <SectionLabel hint="Day payment is due.">Due day</SectionLabel>
          <input
            inputMode="numeric"
            value={draft.dueDay}
            onChange={e => set({ dueDay: e.target.value.replace(/\D/g, '').slice(0, 2) })}
            placeholder="e.g. 5"
            className={inputClass()}
          />
        </div>
      </div>

      <div>
        <SectionLabel>Minimum payment</SectionLabel>
        <MoneyField
          value={draft.minPayment}
          onChange={moneyChangeHandler(v => set({ minPayment: v }))}
        />
      </div>

      <p className="text-11 text-slate-500 dark:text-slate-400">
        Spending from the cutoff day goes on the next bill. With no cutoff
        day, the card bills by calendar month.
      </p>
    </div>
  )
}
