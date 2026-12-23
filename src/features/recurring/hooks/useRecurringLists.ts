import { useMemo } from 'react'

import db from '@/db/db'
import { creditCardBills } from '@/features/accounts/lib/creditBills'
import { enrichRecurring, frequencyGroups, loanDuesOf, monthlyTotal } from '@/features/recurring/lib/recurringList'
import { isBillRecurring, isIncomeRecurring, isTransferRecurring } from '@/features/recurring/lib/recurringWrite'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { LoanDue } from '@/features/recurring/lib/recurringList'

/**
 * What the Recurring page lists: the bills, the card statements and the loan
 * payments, read live from the ledger.
 */
export function useRecurringLists() {
  const allRec = useLiveQuery(() => db.recurring.toArray(), [], undefined)
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  /* For the card statements below. Unfiltered on purpose: the credit
     arithmetic has to see every future charge, which is the one thing
     scheduledCutoff hides from the spending screens. */
  const accounts = useLiveQuery(() => db.accounts.toArray(), [], [])
  const transactions = useLiveQuery(() => db.transactions.toArray(), [], [])

  // Enrich with the category's icon and colour, which is all the row needs
  // from it.
  const enriched = useMemo(() => enrichRecurring(allRec, categories), [allRec, categories])

  const active = useMemo(() => enriched.filter(r => r.active), [enriched])
  /* Bills and income side by side in the lists, but never in one total: a
     salary is not a negative bill, and adding the two would answer neither
     "what do my bills cost" nor "what comes in". */
  /* Transfers are neither: moving money to savings is not a bill, and it is
     not pay. They have their own list (transfers below). */
  const activeBills = useMemo(() => active.filter(isBillRecurring), [active])
  const transfers = useMemo(() => enriched.filter(isTransferRecurring), [enriched])
  const monthlyIncome = useMemo(() => monthlyTotal(active.filter(isIncomeRecurring)), [active])

  /**
   * Credit card statements, as bills.
   *
   * Derived on read rather than stored - see features/accounts/lib/creditBills. They are kept
   * apart from the bills rather than merged into them because everything below
   * that counts, totals or groups bills is about RECURRING records: a card
   * statement has no frequency to group by and no monthly figure to add to
   * the total, and folding it in would quietly corrupt all three.
   */
  const cardBills = useMemo(
    () => creditCardBills({ accounts: accounts ?? [], transactions: transactions ?? [] }),
    [accounts, transactions],
  )

  /* Loans with a payment set and something still owed, soonest first - see
     LoanDueRow. Kept apart from the bills for the reason card statements
     are: no frequency to group by, and no place in the bills total. */
  const loanDues = useMemo((): LoanDue[] => loanDuesOf(accounts, transactions), [accounts, transactions])

  const totalMonthly = useMemo(() => monthlyTotal(activeBills), [activeBills])

  /** The All tab, grouped by how often each bill repeats. */
  const groups = useMemo(() => frequencyGroups(enriched), [enriched])

  return {
    allRec,
    categories,
    accounts,
    transactions,
    enriched,
    activeBills,
    monthlyIncome,
    cardBills,
    loanDues,
    totalMonthly,
    groups,
    transfers,
  }
}
