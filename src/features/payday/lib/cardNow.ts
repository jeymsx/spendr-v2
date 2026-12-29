import { bucketOf } from '@/features/accounts/lib/accountMeta'
import { statementDueDate, upcomingDueDate } from '@/features/accounts/lib/creditBills'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { paidForOf } from '@/features/accounts/lib/paidFor'
import { receivedAmount } from '@/features/transactions/lib/transferLegs'

import { addDays, dayOf, isoDay, startOfDay } from './days'

import type { Account, Transaction } from '@/types'

/**
 * What a credit card takes from the money you have, for the payday sum.
 *
 * A purchase counts on the day it is bought, billed or not, so all of what
 * the card is owed is here and paying the bill later changes nothing: the
 * money goes down and what is owed goes down with it. The one part left out
 * is a charge dated on or after the next payday, which is how the months of an
 * installment plan are kept: each belongs to the salary of its own month.
 */

const round2 = (n: number): number => Math.round(n * 100) / 100

/** What there is to pay on a card, for a plan to choose how much of. */
export interface CardToPay {
  /** What the bill still wants, in the card's own currency. */
  amount: number
  /** The least the bank accepts, or 0 when it is not known. */
  minimum: number
  due: Date | null
  /** The last day it covers, YYYY-MM-DD: what a payment is matched against later. */
  through: string
  /** False while the statement is still open and this is only what is on it so far. */
  billed: boolean
}

export interface CardNow {
  /** What a plan knows it by. A name can be changed; this cannot. */
  key: string
  account: Account
  /** Owed on everything bought before `end`, in the card's currency. Below zero, the card owes you. */
  owed: number
  /** Null with nothing to pay. */
  toPay: CardToPay | null
}

export const cardKey = (a: Pick<Account, 'syncId' | 'name'>): string => a.syncId || a.name

const isCharge = (t: Transaction, name: string): boolean =>
  (t.type === 'expense' && t.account === name) || (t.type === 'transfer' && t.fromAccount === name)
const isPayment = (t: Transaction, name: string): boolean =>
  (t.type === 'inflow' && t.account === name) || (t.type === 'transfer' && t.toAccount === name)

/**
 * What is still owed on everything bought up to and including the day
 * `through`, less every payment since the start. The payment for a bill comes
 * after the day it closed, so payments of any date count - but not one made for
 * a charge dated later still, which is that charge's (accounts/lib/paidFor.ts).
 */
export function owedThrough(name: string, transactions: readonly Transaction[], through: string): number {
  const last = dayOf(through)
  if (!last) return 0
  const end = addDays(last, 1).getTime()
  const paidFor = paidForOf(name, transactions)
  let owed = 0
  for (const t of transactions) {
    if (isCharge(t, name)) {
      if (Date.parse(t.date) < end) owed += t.amount ?? 0
    } else if (isPayment(t, name)) {
      const named = paidFor.get(t)
      owed -= t.type === 'transfer' ? receivedAmount(t) : (t.amount ?? 0)
      if (named && named.at >= end) owed += named.amount
    }
  }
  return round2(owed)
}

/**
 * Every card with something on it, as the next payday finds it.
 *
 * @param end  the payday: a charge dated on it or after belongs to the next one
 */
export function cardsNow({
  accounts,
  transactions,
  now,
  end,
}: {
  accounts: readonly Account[]
  transactions: Transaction[]
  now: Date
  end: Date
}): CardNow[] {
  const today = isoDay(now)
  const lastDay = isoDay(addDays(startOfDay(end), -1))
  return accounts
    .filter(a => bucketOf(a) === 'credit')
    .map(account => {
      const status = getCreditStatus(account, transactions, now)
      const bought = owedThrough(account.name, transactions, lastDay < today ? today : lastDay)
      /* Paid ahead for the coming months of a plan, the card is in credit
         only until those months are billed: that money is spoken for. It is
         yours to spend once nothing later will ask for it. */
      const owed = bought < 0 ? round2(Math.min(0, status.signedBalance)) : bought
      const dueDay = Number(account.dueDate) || null
      let toPay: CardToPay | null = null
      if (status.stmtOutstanding > 0.005) {
        toPay = {
          amount: round2(status.stmtOutstanding),
          minimum: round2(status.minimumDue),
          due: statementDueDate(status.cycleEnd, dueDay),
          through: isoDay(status.cycleEnd),
          billed: true,
        }
      } else {
        const soFar = owedThrough(account.name, transactions, today)
        if (soFar > 0.005) {
          toPay = { amount: soFar, minimum: 0, due: upcomingDueDate(status, dueDay), through: today, billed: false }
        }
      }
      return { key: cardKey(account), account, owed, toPay }
    })
}
