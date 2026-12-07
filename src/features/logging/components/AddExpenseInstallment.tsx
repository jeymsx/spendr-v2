import { INSTALLMENT_TERMS, MIN_TERM, MAX_TERM, fmtShortDate, fmtDateLabel } from '@/features/logging/lib/terms'
import { fmt } from '@/shared/lib/money/money'
import Rail from '@/shared/ui/Rail'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { statementFor } from '@/features/accounts/lib/creditBills'
import type { Account } from '@/types'

/** The statement a date is billed on, and when that is due. */
export type StatementBill = ReturnType<typeof statementFor>

export interface AddExpenseInstallmentProps {
  isCredit: boolean
  isEdit: boolean
  isDivided: boolean
  clearDivision: () => void
  setCustomTerm: (custom: boolean) => void
  setInstallMonths: (months: number) => void
  termIsCustom: boolean
  installMonths: number
  isInstallment: boolean
  amount: number
  account: Account | null
  installTotal: number
  dateBill: StatementBill | null
  lastBill: StatementBill | null
  date: string
  /** The last payment's date, while it is a plan. */
  installLast: string | null
}

/** Splitting a card purchase into instalments, on the expense form. Part of ../AddExpense.tsx. */
export default function AddExpenseInstallment({
  isCredit,
  isEdit,
  isDivided,
  clearDivision,
  setCustomTerm,
  setInstallMonths,
  termIsCustom,
  installMonths,
  isInstallment,
  amount,
  account,
  installTotal,
  dateBill,
  lastBill,
  date,
  installLast,
}: AddExpenseInstallmentProps) {
  return (
    <>
      {/* Installment — credit accounts only, never on an edit, and never on
          a purchase that is divided (see isDivided): a division has no plan
          to be part of, so the term picker gives way to a note and a way to
          remove the split.

          A term is not a property of this row, it is how many rows exist:
          picking 6 writes six charges dated a month apart. Offering it here
          would mean "change 6 into 3" has to delete three future charges
          and "3 into 6" has to invent three, which is a different operation
          from editing the one you opened. Delete the plan and re-enter it,
          which is what deleteTxGroup already handles as a unit. */}
      {isCredit && !isEdit && isDivided && (
        <div>
          <SectionLabel>Installment</SectionLabel>
          <p className="text-11 text-slate-500 dark:text-slate-400 px-1">
            Installments can&apos;t be split.{' '}
            <button type="button" onClick={clearDivision} className="font-semibold text-primary active:opacity-60">
              Remove the split
            </button>{' '}
            to pay in installments.
          </p>
        </div>
      )}
      {isCredit && !isEdit && !isDivided && (
        <div>
          <SectionLabel>Installment</SectionLabel>
          {/* -mx-4 px-4 to cancel the form's own px-4.

              Without it the scrollport stopped where the form's padding
              did, so a chip scrolling out was cut off 16px short of the
              screen with a strip of empty page beyond it - the row read as
              clipped rather than as continuing past the edge. Widening the
              port to the full screen and putting the 16px back as padding
              keeps the resting row aligned with every other field while
              letting the chips run off both sides. */}
          <Rail className="items-center gap-1.5 -mx-4 px-4 scroll-px-4">
            {[0, ...INSTALLMENT_TERMS].map(n => (
              <button
                key={n}
                onClick={() => {
                  setCustomTerm(false)
                  setInstallMonths(n)
                }}
                className={[
                  'shrink-0 px-3.5 h-[38px] rounded-full text-xs font-semibold',
                  'border press press-chip',
                  !termIsCustom && installMonths === n
                    ? 'bg-primary border-primary text-on-primary'
                    : 'bg-white dark:bg-primary/[0.07] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-primary/[0.14]',
                ].join(' ')}
              >
                {n === 0 ? 'Off' : `${n} mo`}
              </button>
            ))}
            <button
              onClick={() => setCustomTerm(true)}
              className={[
                'shrink-0 px-3.5 h-[38px] rounded-full text-xs font-semibold',
                'border press press-chip',
                termIsCustom
                  ? 'bg-primary border-primary text-on-primary'
                  : 'bg-white dark:bg-primary/[0.07] text-slate-600 dark:text-slate-300 border-slate-200/80 dark:border-primary/[0.14]',
              ].join(' ')}
            >
              Custom
            </button>

            {/* Sits inside the same scrolling row so the control stays one line. */}
            {termIsCustom && (
              <input
                type="text"
                inputMode="numeric"
                autoFocus
                placeholder="24"
                title={`${MIN_TERM}–${MAX_TERM} months`}
                aria-label={`Custom term in months, ${MIN_TERM} to ${MAX_TERM}`}
                value={installMonths > 1 ? String(installMonths) : ''}
                onChange={e => {
                  const digits = e.target.value.replace(/[^0-9]/g, '').slice(0, 2)
                  setInstallMonths(digits ? Math.min(Number(digits), MAX_TERM) : 0)
                }}
                className="shrink-0 w-[72px] px-2 h-[38px] rounded-full text-xs font-semibold tabular-nums text-center
                  bg-white dark:bg-primary/[0.07] text-slate-800 dark:text-white outline-none
                  border border-primary/60 dark:border-primary/60
                  placeholder-slate-300 dark:placeholder-slate-600"
              />
            )}
          </Rail>
          {isInstallment && (
            <p className="text-11 text-slate-500 dark:text-slate-400 mt-2 px-1 tabular-nums">
              {installMonths} × {fmt(amount, account?.currency)} ={' '}
              <span className="font-semibold text-slate-700 dark:text-slate-200">
                {fmt(installTotal, account?.currency)}
              </span>{' '}
              total
              {' · '}
              {/* Due dates when the card has a due day; the billing dates otherwise. */}
              {dateBill?.due && lastBill?.due
                ? `due ${fmtShortDate(dateBill.due)} → ${fmtShortDate(lastBill.due)}`
                : `${fmtDateLabel(date)} → ${fmtDateLabel(installLast!)}`}
            </p>
          )}
        </div>
      )}
    </>
  )
}
