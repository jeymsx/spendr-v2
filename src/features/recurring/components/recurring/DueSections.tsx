import Card from '@/shared/ui/Card'
import SectionLabel from '@/shared/ui/SectionLabel'

import CardBillRow from './CardBillRow'
import LoanDueRow from './LoanDueRow'

import type { CardBill } from '@/features/accounts/lib/creditBills'
import type { LoanDue } from '@/features/recurring/lib/recurringList'
import type { NavigateFunction } from 'react-router-dom'

interface DueSectionsProps {
  cardBills: CardBill[]
  loanDues: LoanDue[]
  onPayCard: (bill: CardBill) => void
  onPayLoan: (due: LoanDue) => void
  navigate: NavigateFunction
}

/* What you owe that is not a recurring record: card statements and loan
   payments. Its own piece because it shows with no bills at all too - a
   ledger with a card or a loan and nothing on Recurring still has these
   to pay, and the empty state used to hide them. */
export default function DueSections({ cardBills, loanDues, onPayCard, onPayLoan, navigate }: DueSectionsProps) {
  return (
    <>
      {/* Statements first. A card bill is usually the largest single
          thing owed in a month, and it is the one with a late fee
          attached to missing it. */}
      {cardBills.length > 0 && (
        <div className="px-5 mb-5">
          <SectionLabel inset="none" gap="normal">
            Card statements
          </SectionLabel>
          <Card clip>
            {cardBills.map((b, i) => (
              <CardBillRow
                key={b.id}
                bill={b}
                onPay={onPayCard}
                onOpen={x => navigate(`/accounts/${x.account.id}`)}
                isLast={i === cardBills.length - 1}
              />
            ))}
          </Card>
        </div>
      )}

      {loanDues.length > 0 && (
        <div className="px-5 mb-5">
          <SectionLabel inset="none" gap="normal">
            Loan payments
          </SectionLabel>
          <Card clip>
            {loanDues.map((l, i) => (
              <LoanDueRow
                key={l.account.id}
                due={l}
                onPay={onPayLoan}
                onOpen={a => navigate(`/accounts/${a.id}`)}
                isLast={i === loanDues.length - 1}
              />
            ))}
          </Card>
        </div>
      )}
    </>
  )
}
