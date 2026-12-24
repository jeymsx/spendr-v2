import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import { dueWords } from '@/shared/lib/dayWords'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import ListRow from '@/shared/ui/ListRow'

import type { LoanDue } from '@/features/recurring/lib/recurringList'
import type { Account } from '@/types'

/**
 * A loan's next payment, beside the card statements.
 *
 * Not a recurring bill, though it recurs: a bill posts its whole amount as
 * spending, and a loan payment is mostly your own money paying down what you
 * owe - only the interest is spending. So it is listed here the way a card
 * statement is, derived from the loan (features/accounts/lib/loans loanStatus) rather than
 * stored, and Pay opens the loan's own sheet, which splits it.
 *
 * The loan's logo square rather than a card face: a loan is not drawn as a
 * card anywhere (accounts/HoldingTile).
 */
interface LoanDueRowProps {
  due: LoanDue
  onPay: (due: LoanDue) => void
  onOpen?: (account: Account) => void
  isLast: boolean
}

export default function LoanDueRow({ due, onPay, onOpen, isLast }: LoanDueRowProps) {
  const { account, status } = due
  const cur = account.currency || currencyOfAccountName(account.name)
  const next = status.nextDue!.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  const tone = status.overdue
    ? 'text-red-500 dark:text-red-400 font-semibold'
    : status.paidThisCycle
      ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
      : 'text-slate-500 dark:text-slate-400'
  /* One word once it is paid, because the line is narrow: the next date is a
     tap away, and in the row's label for a screen reader. */
  const label = !status.overdue && status.paidThisCycle ? 'Paid' : dueWords(status.nextDue!).text

  return (
    <ListRow
      onClick={() => onOpen?.(account)}
      aria-label={`Open ${account.name}${status.paidThisCycle ? `, paid, next due ${next}` : ''}`}
      tile={<BrandSquare acct={account} size={40} className="rounded-2xl" />}
      title={account.name}
      value={fmt(status.next!.amount, cur)}
      sub={<span className={tone}>{label}</span>}
      subLines="all"
      /* The interest is under the amount, where a card puts its minimum: the
         one part of the payment that is spending. */
      note={status.next!.interest > 0.005 ? `${fmtCompact(status.next!.interest, cur)} interest` : 'no interest'}
      action={
        <Button size="xs" variant="tint" className="px-3" onClick={() => onPay(due)}>
          Pay
        </Button>
      }
      line={!isLast}
    />
  )
}
