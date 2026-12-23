import { fmtStatement } from '@/features/logging/lib/statementLabel'
import { fmtShortDate, localDateStr } from '@/features/logging/lib/terms'
import DateField from '@/shared/ui/DateField'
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
        <DateField
          label={isInstallment ? 'Purchase date' : 'Date'}
          value={date}
          /* The future is allowed for a plan, and nowhere else - see
             futureOk. */
          max={futureOk ? undefined : localDateStr(new Date())}
          onChange={setDate}
        />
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
