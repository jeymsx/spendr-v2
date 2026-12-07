import { inputClass } from '@/features/accounts/components/Shared'
import { rateLabel } from '@/features/accounts/lib/loans'
import { baseDecimals } from '@/shared/lib/money/money'
import { moneyChangeHandler } from '@/shared/lib/money/moneyInput'
import Divider from '@/shared/ui/Divider'
import Field from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import SectionLabel from '@/shared/ui/SectionLabel'

export interface AccountFormTermsProps {
  isLoanType: boolean
  minPayment: string
  setMinPayment: (v: string) => void
  currency: string
  dueDay: string
  setDueDay: (v: string) => void
  isEdit: boolean
  loanMonths: string
  setLoanMonths: (v: string) => void
  interestRate: string
  setInterestRate: (v: string) => void
  loanRate: string
  loanMonthsLeft: number | null
  type: string
  creditLimit: string
  setCreditLimit: (v: string) => void
  lateFee: string
  setLateFee: (v: string) => void
  cutoffDay: string
  setCutoffDay: (v: string) => void
  statementDay: string
  setStatementDay: (v: string) => void
}

/** A loan's terms and a card's terms on the account form. Part of ../AccountForm.tsx. */
export default function AccountFormTerms({
  isLoanType,
  minPayment,
  setMinPayment,
  currency,
  dueDay,
  setDueDay,
  isEdit,
  loanMonths,
  setLoanMonths,
  interestRate,
  setInterestRate,
  loanRate,
  loanMonthsLeft,
  type,
  creditLimit,
  setCreditLimit,
  lateFee,
  setLateFee,
  cutoffDay,
  setCutoffDay,
  statementDay,
  setStatementDay,
}: AccountFormTermsProps) {
  return (
    <>
      {/* Loan fields: what the lender's statement shows. The rate is
          optional and worked out from the months left when blank. */}
      {isLoanType && (
        <div className="flex flex-col gap-4 pt-1">
          <Divider />

          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Monthly payment</SectionLabel>
              <MoneyField
                value={minPayment === '0' ? '' : minPayment}
                onChange={moneyChangeHandler(setMinPayment, baseDecimals(currency))}
                currency={currency}
              />
            </div>
            <div>
              <SectionLabel>Due day</SectionLabel>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                value={dueDay}
                onChange={e => setDueDay(e.target.value)}
                placeholder="1–31"
                className={inputClass(false)}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            {!isEdit && (
              <div>
                <SectionLabel>Months left</SectionLabel>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="600"
                  value={loanMonths}
                  onChange={e => setLoanMonths(e.target.value)}
                  placeholder="e.g. 48"
                  className={inputClass(false)}
                />
              </div>
            )}
            <div>
              <SectionLabel>Interest / mo</SectionLabel>
              <Field
                value={interestRate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setInterestRate(e.target.value.replace(/[^0-9.]/g, ''))
                }
                inputMode="decimal"
                placeholder={!isEdit && loanRate ? rateLabel(loanRate) : 'Optional'}
                right={<span className="text-sm">%</span>}
              />
            </div>
          </div>

          <p className="text-11 text-slate-400 dark:text-slate-500 px-1 -mt-2">
            {loanMonthsLeft != null && Number.isFinite(loanMonthsLeft)
              ? `About ${loanMonthsLeft} ${loanMonthsLeft === 1 ? 'payment' : 'payments'} left${loanRate ? ` at ${rateLabel(loanRate)}% a month` : ''}`
              : loanMonthsLeft === Infinity
                ? 'The payment does not cover the interest'
                : isEdit
                  ? 'Add the monthly payment to see how many are left'
                  : 'Leave the rate blank and it is worked out from the months left'}
          </p>
        </div>
      )}

      {/* Credit-only fields */}
      {type === 'credit' && (
        <div className="flex flex-col gap-4 pt-1">
          <Divider />

          <div>
            <SectionLabel>Credit limit</SectionLabel>
            <MoneyField value={creditLimit === '0' ? '' : creditLimit} onChange={moneyChangeHandler(setCreditLimit)} />
          </div>

          <div>
            <SectionLabel>Minimum payment</SectionLabel>
            <MoneyField value={minPayment === '0' ? '' : minPayment} onChange={moneyChangeHandler(setMinPayment)} />
          </div>

          {/* What paying late costs. Both optional - leave them blank
              and the card simply never offers an estimate. */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Interest / mo</SectionLabel>
              <Field
                value={interestRate}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                  setInterestRate(e.target.value.replace(/[^0-9.]/g, ''))
                }
                inputMode="decimal"
                placeholder="3.0"

                right={<span className="text-sm">%</span>}
              />
            </div>
            <div>
              <SectionLabel>Late fee</SectionLabel>
              <MoneyField value={lateFee === '0' ? '' : lateFee} onChange={moneyChangeHandler(setLateFee)} />
            </div>
          </div>

          {/* The cutoff day is what a card's cycle runs on (utils/
              creditCycle.ts). The Statement day is only a fallback for a
              card with no cutoff - the day it closes, so the next one
              starts the day after - and nothing reads it otherwise, so
              it is asked for only while there is no cutoff to say it.
              It used to sit beside the other two, promising a thing it
              did not do. */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <SectionLabel>Cutoff</SectionLabel>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                value={cutoffDay}
                onChange={e => setCutoffDay(e.target.value)}
                placeholder="1–31"
                className={inputClass(false)}
              />
            </div>
            <div>
              <SectionLabel>Due</SectionLabel>
              <input
                type="number"
                inputMode="numeric"
                min="1"
                max="31"
                value={dueDay}
                onChange={e => setDueDay(e.target.value)}
                placeholder="1–31"
                className={inputClass(false)}
              />
            </div>
            {!cutoffDay.trim() && (
              <div>
                <SectionLabel hint="Used only when there is no cutoff.">Statement</SectionLabel>
                <input
                  type="number"
                  inputMode="numeric"
                  min="1"
                  max="31"
                  value={statementDay}
                  onChange={e => setStatementDay(e.target.value)}
                  placeholder="1–31"
                  className={inputClass(false)}
                />
              </div>
            )}
          </div>

          <p className="text-11 text-slate-400 dark:text-slate-500 px-1 -mt-2">
            Cutoff is the day a new statement starts. Spending from this day goes on the next bill. Due is the deadline
            to pay.
            {!cutoffDay.trim() && ' With no cutoff, the day after the statement day starts a new statement.'}
          </p>
        </div>
      )}
    </>
  )
}
