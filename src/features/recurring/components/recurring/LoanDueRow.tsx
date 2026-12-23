import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import { dueWords } from '@/shared/lib/dayWords'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt, fmtCompact } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import Divider from '@/shared/ui/Divider'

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
    <>
      <div className="w-full flex items-center gap-3 pr-4">
        <button
          type="button"
          onClick={() => onOpen?.(account)}
          aria-label={`Open ${account.name}${status.paidThisCycle ? `, paid, next due ${next}` : ''}`}
          className="flex-1 min-w-0 flex items-center gap-3 pl-4 py-4 text-left
            active:bg-slate-50 dark:active:bg-white/[0.04] transition-colors"
        >
          <BrandSquare acct={account} size={40} className="rounded-2xl" />

          {/* As a card statement's row: two lines, each sharing its own width.
              The interest is under the amount, where a card puts its minimum:
              the one part of the payment that is spending. */}
          <span className="flex-1 min-w-0">
            <span className="flex items-baseline justify-between gap-3 text-14 font-semibold text-slate-800 dark:text-white">
              <span className="min-w-0 truncate">{account.name}</span>
              <span className="shrink-0 tabular-nums">{fmt(status.next!.amount, cur)}</span>
            </span>
            <span className="flex flex-wrap items-baseline justify-between gap-x-2 mt-0.5 text-11">
              <span className={tone}>{label}</span>
              <span className="tabular-nums text-slate-400 dark:text-slate-500">
                {status.next!.interest > 0.005 ? `${fmtCompact(status.next!.interest, cur)} interest` : 'no interest'}
              </span>
            </span>
          </span>
        </button>

        <Button
          size="xs"
          variant="tint"
          className="shrink-0 px-3"
          onClick={(e: React.MouseEvent<HTMLButtonElement>) => {
            e.stopPropagation()
            onPay(due)
          }}
        >
          Pay
        </Button>
      </div>
      {!isLast && <Divider inset="glyph" />}
    </>
  )
}
