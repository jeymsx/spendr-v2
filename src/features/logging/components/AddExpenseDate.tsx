import { fmtStatement } from '@/features/logging/lib/statementLabel'
import { fmtShortDate, localDateStr } from '@/features/logging/lib/terms'
import { IconCalendar } from '@/shared/components/Icons'
import DateInput from '@/shared/ui/DateInput'
import { fieldFrame } from '@/shared/ui/Field'
import SectionLabel from '@/shared/ui/SectionLabel'

import type { StatementBill } from './AddExpenseInstallment'

export interface AddExpenseDateProps {
  date: string
  setDate: (date: string) => void
  isInstallment: boolean
  futureOk: boolean
  dateBill: StatementBill | null
}

/** The expense form's date, and the statement it lands on. Part of ./AddExpense.tsx. */
export default function AddExpenseDate({ date, setDate, isInstallment, futureOk, dateBill }: AddExpenseDateProps) {
  return (
    <>
      {/* Date — last */}
      <div>
        <SectionLabel>{isInstallment ? 'Purchase date' : 'Date'}</SectionLabel>
        <div className={fieldFrame()}>
          <span className="text-slate-400 dark:text-slate-500 shrink-0">
            <IconCalendar />
          </span>
          <DateInput
            aria-label="Date"
            value={date}
            /* The future is allowed for a plan, and nowhere else - see
               futureOk. */
            max={futureOk ? undefined : localDateStr(new Date())}
            onChange={(e: { target: { value: string } }) => e.target.value && setDate(e.target.value)}

            className="flex-1 min-w-0 bg-transparent text-sm font-medium text-slate-800 dark:text-white outline-none"
          />
        </div>
        {dateBill && (
          <p className="text-11 text-slate-500 dark:text-slate-400 mt-2 px-1">
            {isInstallment
              ? `First payment ${dateBill.due ? `due ${fmtShortDate(dateBill.due)}, ` : ''}on the ${fmtStatement(dateBill)} statement`
              : `${dateBill.due ? `Due ${fmtShortDate(dateBill.due)}, on` : 'On'} the ${fmtStatement(dateBill)} statement`}
          </p>
        )}
      </div>
    </>
  )
}
