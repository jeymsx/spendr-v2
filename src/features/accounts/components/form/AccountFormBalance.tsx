import { symbolOf, currencyOf } from '@/shared/lib/money/currency'
import { baseDecimals, fmt } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'

export interface AccountFormBalanceProps {
  isEdit: boolean
  isInvestmentType: boolean
  isCardType: boolean
  isLoanType: boolean
  owedField: string
  startingBal: string
  setOwedNow: (v: string) => void
  currency: string
  setStartingBal: (v: string) => void
  owedChange: number
  adjustDiff: number
  setCurrencyOpen: (open: boolean) => void
  saving: boolean
  investedStart: string
  setInvestedStart: (v: string) => void
}

/** The account form's balance, its correction, and what went into an investment. Part of ../AccountForm.tsx. */
export default function AccountFormBalance({
  isEdit,
  isInvestmentType,
  isCardType,
  isLoanType,
  owedField,
  startingBal,
  setOwedNow,
  currency,
  setStartingBal,
  owedChange,
  adjustDiff,
  setCurrencyOpen,
  saving,
  investedStart,
  setInvestedStart,
}: AccountFormBalanceProps) {
  return (
    <>
      {/* The balance, in both modes.

          Editing it used to mean leaving: an "Adjust balance" pill in
          the corner swapped the whole form for a second screen with a
          read-only "Current balance" card, one input, and its own
          Cancel and Apply pair. Three of those four things were already
          on the form you came from, and the fourth is a number you
          type - which is a field, not a screen.

          So it is a field. What makes it safe to edit directly is the
          line underneath: the balance is not a number the app stores
          for you, it is the sum of your ledger, and correcting it
          WRITES a transaction. Saying so as you type is the whole
          design - the old screen said it too, but only after you had
          committed to going there.

          A credit card gets its own version, "Amount owed now": what it
          owes comes off the statement and the ledger, so it is not
          typed over - the difference is written as a correction on the
          card instead, and a new card can say what it already owes. */}
      {/* An investment's value is changed from its own page, where it
          is dated; here it only says so. */}
      {isEdit && isInvestmentType && (
        <p className="px-1 text-12 text-slate-500 dark:text-slate-400">
          To change what it is worth, use Update value on its page.
        </p>
      )}

      {(!isEdit || !isInvestmentType) && (
        <div>
          <SectionLabel
            hint={isCardType && !isEdit ? 'What the card already owes. Leave it blank for a new card.' : undefined}
          >
            {isCardType
              ? 'Amount owed now'
              : isLoanType
                ? isEdit
                  ? 'Owed'
                  : 'Amount owed'
                : isInvestmentType
                  ? 'Value now'
                  : isEdit
                    ? 'Balance'
                    : 'Starting balance'}
          </SectionLabel>
          {/* A card's figure is what it owes - not stored, but worked out
              from its ledger - so it has a field of its own. */}
          <MoneyField
            value={isCardType ? owedField : startingBal === '0' ? '' : startingBal}
            onChange={
              isCardType
                ? moneyChangeHandler(setOwedNow, baseDecimals(currency))
                : moneyChangeHandler(setStartingBal, baseDecimals(currency))
            }
            currency={currency}
          />
          {isEdit && isCardType && owedChange !== 0 && (
            <p className="mt-2 px-1 text-12 font-medium text-slate-500 dark:text-slate-400">
              {`Records a ${fmt(Math.abs(owedChange), currency)} correction to what you owe. It won't count as ${owedChange > 0 ? 'spending' : 'income'}.`}
            </p>
          )}
          {/* A correction moves the balance and net worth, and is not
              counted as income or spending - so the line says that,
              rather than calling it one. */}
          {isEdit && adjustDiff !== 0 && (
            <p className="mt-2 px-1 text-12 font-medium text-slate-500 dark:text-slate-400">
              {isLoanType
                ? `Records a ${fmt(Math.abs(adjustDiff), currency)} correction to what you owe`
                : `Records a ${adjustDiff > 0 ? '+' : '−'}${fmt(Math.abs(adjustDiff), currency)} correction. It won't count as ${adjustDiff > 0 ? 'income' : 'spending'}.`}
            </p>
          )}

          {/* Under the balance, because that is the figure it labels.
              A dollar account in a peso ledger is the case this exists
              for, and the row is quiet when there is nothing unusual to
              say: the ledger's own currency needs no explaining. */}
          {!(isEdit && isCardType) && (
            <button
              type="button"
              onClick={() => setCurrencyOpen(true)}
              disabled={saving}
              className="mt-3 flex items-center gap-2 px-1 active:opacity-60"
            >
              <span className="text-12 text-slate-400 dark:text-slate-500">Currency</span>
              <span className="text-12 font-semibold text-slate-700 dark:text-slate-200">
                {symbolOf(currency)} {currency}
              </span>
              <span className="text-12 text-slate-400 dark:text-slate-500 truncate">{currencyOf(currency).name}</span>
              <svg
                className="shrink-0 text-slate-300 dark:text-slate-600"
                width="12"
                height="12"
                viewBox="0 0 14 14"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
              >
                <polyline points="5,2 9,7 5,12" />
              </svg>
            </button>
          )}
        </div>
      )}

      {/* What went in, so "Paid in" and the gain beside it are right
          from the first day. Money added later is a transfer, and is
          counted on its own. */}
      {isInvestmentType && (
        <div>
          <SectionLabel>{isEdit ? 'Paid in before you added it' : 'Paid in so far'}</SectionLabel>
          <MoneyField
            value={investedStart}
            onChange={moneyChangeHandler(setInvestedStart, baseDecimals(currency))}
            currency={currency}
          />
          <p className="mt-2 px-1 text-12 text-slate-500 dark:text-slate-400">
            {isEdit ? 'Money you move into it here is added on top.' : 'Leave it blank if it is the same as the value.'}
          </p>
        </div>
      )}
    </>
  )
}
