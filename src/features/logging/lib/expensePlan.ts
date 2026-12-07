import { statementFor } from '@/features/accounts/lib/creditBills'
import { monthsAfter, parseDateLocal } from '@/features/recurring/lib/recurring'
import { isInstallmentRow } from '@/features/transactions/lib/installments'

import { INSTALLMENT_TERMS } from './terms'

import type { Account, Transaction } from '@/types'

/** What the expense form knows about a payment plan, worked out from its fields. */
export function expensePlan({
  account,
  installMonths,
  customTerm,
  amount,
  date,
  isEdit,
  editTx,
  splitLegs,
  people,
}: {
  account: Account | null
  installMonths: number
  customTerm: boolean
  amount: number
  date: string
  isEdit: boolean
  editTx: Transaction | null
  splitLegs: unknown[] | null
  people: unknown[] | null
}) {
  // Installments only exist on credit accounts. `amount` is the monthly figure
  // the card or BNPL app quotes -- interest already baked in -- so a 0% term and
  // an interest-bearing term are entered exactly the same way, and the total is
  // always what they actually bill rather than a number we derived.
  const isCredit = account?.type === 'credit'
  const isInstallment = isCredit && installMonths > 1
  /* Divided, by category or with people. A plan and a division are different
     ways of writing the purchase down - a plan is N charges on the card, a
     division is legs and receivables - and the save path has no way to do
     both, so the form never lets it be asked: with a division on, there is no
     term to pick (see Installment below), and with a term picked there is no
     door to divide. It used to allow both and quietly save the plan without
     the division, while the review sheet still showed it. */
  const isDivided = !!splitLegs?.length || !!people?.length
  const installTotal = Math.round(amount * installMonths * 100) / 100
  const installLast = isInstallment ? monthsAfter(date, installMonths - 1) : null
  const termIsCustom = customTerm || (installMonths > 1 && !INSTALLMENT_TERMS.includes(installMonths))

  /* Which bill the date lands on, and when that bill is due.

     A plan's rows are dated from the day it was bought, one a month, and each
     is billed on the statement running on its date. The field used to be
     called "First payment", and the natural answer to that is the day you
     pay - which is a statement late, and moves every month of the plan with
     it. So the field asks for the purchase date, the day people actually
     know, and this line answers in the terms they were thinking in: the due
     date. Shown too when moving one payment of a plan by hand, which is the
     way out for a plan already saved a month late. */
  const editsPlanPayment = isEdit && isCredit && isInstallmentRow(editTx)
  const billOf = (day: string | null) => {
    const d = parseDateLocal(day)
    return d ? statementFor(account, d) : null
  }
  /* The future is for a plan and nowhere else: a plan whose payments start
     later is dated on, and its later payments are in the future by
     definition - so is moving one. Both the picker's `max` and the check
     below read this, so the one cannot allow what the other refuses. */
  const futureOk = isInstallment || editsPlanPayment
  const dateBill = isInstallment || editsPlanPayment ? billOf(date) : null
  const lastBill = isInstallment ? billOf(installLast) : null

  return {
    isCredit,
    isInstallment,
    isDivided,
    installTotal,
    installLast,
    termIsCustom,
    editsPlanPayment,
    futureOk,
    dateBill,
    lastBill,
  }
}
