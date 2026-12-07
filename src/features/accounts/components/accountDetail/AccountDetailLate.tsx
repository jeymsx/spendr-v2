import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'

import type { AcctFmt, CreditData, LateInfo } from '@/features/accounts/components/AccountDetail'

export interface AccountDetailLateProps {
  isCredit: boolean
  lateInfo: LateInfo | null
  acctFmt: AcctFmt
  creditData: CreditData | null
  logFinanceCharge: () => void
  loggingCharge: boolean
}

/** A card that is late, and what that is about to cost. Part of ../AccountDetail.tsx. */
export default function AccountDetailLate({
  isCredit,
  lateInfo,
  acctFmt,
  creditData,
  logFinanceCharge,
  loggingCharge,
}: AccountDetailLateProps) {
  return (
    <>
      {/* ── Late, and what that is about to cost ──

          Only when it can say what that is. There used to be a third state,
          for a card with no interest rate: the same red "N days overdue -
          PX unpaid" headline, under it "Add an interest rate to this card to
          estimate what that costs."

          Both halves were wrong. The headline is already the last line of the
          Last billing cycle card above, word for word, so the box repeated a
          sentence the reader had just read. And the body had nothing to
          report - it was a prompt to go and configure something, dressed as
          an alert about money. A card with no rate set is the DEFAULT, so
          that empty version was the one most people saw.

          What survives is the two states that carry a figure the page does
          not otherwise have: the estimate, and the note that one was already
          logged. */}
      {isCredit && lateInfo?.isLate && (lateInfo.alreadyLogged || lateInfo.canEstimate) && (
        <section className="px-5 mt-5">
          <Card padding="md" className="border border-red-200 dark:border-red-500/30">
            {/* Three lines became one and a button. The first draft explained
                the estimate in a paragraph, and a paragraph about a caveat is
                longer than the fact it qualifies - "Estimated" on the button
                says the same thing in one word. */}
            <p className="text-13 font-semibold text-red-500 dark:text-red-400">
              {lateInfo.daysLate} day{lateInfo.daysLate === 1 ? '' : 's'} overdue
              {' · '}
              {acctFmt(creditData!.stmtOutstanding)} unpaid
            </p>
            {lateInfo.alreadyLogged ? (
              <p className="mt-1.5 text-13 text-slate-500 dark:text-slate-400">
                Finance charge logged. Edit it in the list below if your statement differs.
              </p>
            ) : (
              <>
                <p className="mt-1.5 text-13 text-slate-600 dark:text-slate-300 tabular-nums">
                  {acctFmt(lateInfo.interest)} interest + {acctFmt(lateInfo.lateFee)} late fee
                </p>
                <Button
                  variant="tint"
                  size="sm"
                  className="mt-3 px-4"
                  onClick={logFinanceCharge}
                  disabled={loggingCharge}
                >
                  {loggingCharge ? 'Logging…' : `Log ${acctFmt(lateInfo.total)} (estimated)`}
                </Button>
              </>
            )}
          </Card>
        </section>
      )}
    </>
  )
}
