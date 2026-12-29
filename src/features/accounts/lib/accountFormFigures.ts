/** The figures the account form works out from its fields: a loan's rate and months, a card's owed change. Part of ../components/form/AccountFormSheet.tsx. */

import { cardOwedChange } from '@/db/accountWrites'
import { solveMonthlyRate, monthsToClear } from '@/features/accounts/lib/loans'
import { PH_ACCOUNTS, PH_RETIRED_ACCOUNTS } from '@/features/accounts/lib/phAccounts'
import { roundMoney } from '@/shared/lib/money/currency'
import { numToMoneyStr, parseMoney } from '@/shared/lib/money/moneyInput'

import type { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import type { Account } from '@/types'

/**
 * The institution's own colour, recovered from its name.
 *
 * ColorRail's first swatch puts the house colours back, so it has to know
 * what they were - and for a brand with no hard-coded gradient the only
 * record of that is the preset grid the account was made from. Looked up
 * by name rather than stored, because the name is already the key
 * everywhere else that resolves a brand.
 *
 * @param name the account's name, as typed
 * @param bank the bank it is at, for a name that is not one
 */
export function presetColorOf(name: string, bank = '') {
  const called = (s: string) =>
    [...PH_ACCOUNTS, ...PH_RETIRED_ACCOUNTS].find(p => p.name.toLowerCase() === s.trim().toLowerCase())
  return (called(name) ?? called(bank))?.color ?? null
}

/**
 * A loan's monthly rate, and how many months it has left at the payment.
 *
 * @param p.isLoanType whether the account is a loan
 * @param p.startingBal the owed field, as typed
 * @param p.minPayment the monthly payment field, as typed
 * @param p.interestRate the rate field, as typed
 * @param p.loanMonths the months-left field, as typed
 */
export function loanFigures({
  isLoanType,
  startingBal,
  minPayment,
  interestRate,
  loanMonths,
}: {
  isLoanType: boolean
  startingBal: string
  minPayment: string
  interestRate: string
  loanMonths: string
}) {
  /* A loan's monthly rate: the one typed in, or - left blank - the rate at
     which the monthly payment clears what is owed in the months left. That
     is how lenders quote a loan, and few people know their effective rate. */
  const loanOwed = isLoanType ? parseMoney(startingBal) || 0 : 0
  const loanPayment = isLoanType ? parseMoney(minPayment) || 0 : 0
  const loanRate = (() => {
    if (!isLoanType) return interestRate
    if (String(interestRate).trim()) return interestRate
    const n = parseInt(loanMonths)
    if (!(n > 0) || !(loanPayment > 0) || !(loanOwed > 0)) return ''
    const r = solveMonthlyRate(loanOwed, loanPayment, n)
    return r > 0 ? String(Math.round(r * 100 * 10000) / 10000) : ''
  })()
  const loanMonthsLeft =
    isLoanType && loanPayment > 0 && loanOwed > 0
      ? monthsToClear(loanOwed, loanPayment, (parseFloat(loanRate) || 0) / 100)
      : null
  return { loanRate, loanMonthsLeft }
}

/**
 * The balance correction saving will write, if any.
 *
 * @param p.isEdit whether an existing account is being edited
 * @param p.type the account's type
 * @param p.fieldBalance the balance the field asks for, as stored (a loan's negative)
 * @param p.account the account being edited, if any
 * @param p.currency the account's currency
 */
export function balanceAdjustment({
  isEdit,
  type,
  fieldBalance,
  account,
  currency,
}: {
  isEdit: boolean
  type: string
  fieldBalance: number
  account: Account | null | undefined
  currency: string
}) {
  /* What saving will write, if anything. Zero for a new account, which has
     no balance to correct yet, and for a credit card, whose field is the
     amount it owes - owedChange, below. */
  /* On the cent, not on the float. The field now shows the balance rounded
     (see numToMoneyStr), while the stored figure may still carry noise from
     before rounding existed - 140.0000000123. Compared raw, opening an
     account and pressing Save without touching anything would write a
     "Balance adjustment" transaction for P0.0000000123 and sync it. */
  /* Not for an investment either: its value is updated from its own page,
     which dates the figure - see UpdateValueSheet. */
  return isEdit && type !== 'credit' && type !== 'investment'
    ? roundMoney(fieldBalance - (account?.balance ?? 0), currency)
    : 0
}

/**
 * A card's "Owed" field, and what saving it would write.
 *
 * @param p.isCardType whether the account is a credit card
 * @param p.isEdit whether an existing account is being edited
 * @param p.owedNow the field as typed, or null when untouched
 * @param p.cardStatus where the edited card stands, once its ledger has loaded
 * @param p.currency the account's currency
 */
export function owedFigures({
  isCardType,
  isEdit,
  owedNow,
  cardStatus,
  currency,
}: {
  isCardType: boolean
  isEdit: boolean
  owedNow: string | null
  cardStatus: ReturnType<typeof getCreditStatus> | null
  currency: string
}) {
  /* The same for a card, which has no balance to set: what it owes. The field
     shows what the card owes now until it is typed in, and what saving writes
     is the difference - see cardOwedChange. Zero for a new card until an
     amount is typed, and for an edit until the card's history has loaded. */
  const owedField =
    owedNow ?? (cardStatus && cardStatus.currentBalance > 0 ? numToMoneyStr(cardStatus.currentBalance, currency) : '')
  const owedChange = !isCardType
    ? 0
    : isEdit
      ? owedNow === null || !cardStatus
        ? 0
        : cardOwedChange({ want: parseMoney(owedField), status: cardStatus, currency })
      : cardOwedChange({ want: parseMoney(owedField), status: null, currency })
  return { owedField, owedChange }
}
