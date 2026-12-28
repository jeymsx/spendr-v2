import { receivedAmount } from '@/features/transactions/lib/transferLegs'
import { roundMoney } from '@/shared/lib/money/currency'

import type { Transaction } from '@/types'

/**
 * What an account holds: the one place that works it out.
 *
 *   its opening - expenses + inflows + transfers in - transfers out
 *
 * For a card that reads: charges take it down (a card's debt is stored below
 * zero), payments and refunds bring it back up, and money taken out of it by a
 * transfer is borrowed like any charge.
 *
 * No database in here, so everything can read it: the stored balance
 * (db/balances.ts), the running balance on an account's page, the report, the
 * backup and its restore. getCreditStatus splits the same rows by statement,
 * and balance.test.ts holds it to the same total.
 */

/** One account's share of a transaction: how far its stored balance moves. */
export interface BalanceMove {
  account: string | null | undefined
  delta: number
}

/**
 * What a transaction does to account balances, as the moves it makes - the ONE
 * place that says so.
 *
 * Applying a transaction, undoing it, and posting a whole file of them at
 * once all read this, so they cannot come to disagree about which way money
 * moves. (The CSV import once replayed its own copy of this arithmetic, with
 * the credit-card sign flipped that the comment below documents as a fixed
 * bug.)
 *
 * Partial, because only the fields that move money are read: callers pass the
 * row they are about to write, or just its type, amount and accounts.
 */
export function balanceMoves(tx: Partial<Transaction>): BalanceMove[] {
  const a = tx.amount ?? 0
  if (tx.type === 'expense') return [{ account: tx.account, delta: -a }]
  if (tx.type === 'inflow') return [{ account: tx.account, delta: +a }]
  if (tx.type === 'transfer') {
    /* No credit-card special case, and removing it is the fix.
       There was one: `toCredit ? -a : +a`, on the reasoning that a payment
       "reduces the amount owed". It had the sign backwards. The convention is
       set by the expense above - an expense on a card does `-a`, so a charge
       drives the balance DOWN and a card's debt is stored negative - which
       means a payment moves it back up toward zero, which is `+a`, which is
       exactly what every other destination account does. A transfer adds to
       where it lands; a card is not an exception to that.
       Getting it backwards meant every card payment ever made through the
       transfer form deepened the debt it was paying off. It hid because
       nothing user-facing reads this figure for a credit account - the card
       page and the accounts list both use getCreditStatus().currentBalance,
       derived from the transactions and always right - so the stored number
       drifted quietly underneath. */
    return [
      { account: tx.fromAccount, delta: -a },
      /* What ARRIVED, which is `a` unless the two accounts hold different
         currencies - see features/transactions/lib/transferLegs.ts. A row with no received leg is
         read as `a`, which is what was applied to it when it was written, so
         reversing an old transfer still takes off exactly what it put on. */
      { account: tx.toAccount, delta: +receivedAmount(tx) },
    ]
  }
  return []
}

/** How far one transaction moves one account; 0 when it does not touch it. */
export function moveOn(tx: Partial<Transaction>, accountName: string | null | undefined): number {
  if (!accountName) return 0
  let total = 0
  for (const { account, delta } of balanceMoves(tx)) if (account === accountName) total += delta
  return total
}

/** Every account's total move across a ledger, by name. */
export function ledgerMoves(txs: Iterable<Transaction>): Map<string, number> {
  const totals = new Map<string, number>()
  for (const tx of txs) {
    for (const { account, delta } of balanceMoves(tx)) {
      if (account && delta) totals.set(account, (totals.get(account) ?? 0) + delta)
    }
  }
  return totals
}

/** The part of an account that says how its balance is worked out. */
export interface Settled {
  type?: string
  balance?: number
  opening?: number | null
  currency?: string
}

export const isCard = (account: { type?: string } | null | undefined) => account?.type === 'credit'

/**
 * What an account held before its first transaction here, or null when nobody
 * has worked it out yet.
 *
 * ── A card opens at nothing, whatever its row says ──
 *
 * What a card already owes when it is added is written as a transaction
 * (db/accountWrites.ts recordCardOwed), so there is never a part of its
 * balance that its transactions do not explain. An opening on a card is
 * therefore always a mistake, and one was made: until 2026-09-13 a payment
 * deepened the debt it was paying off, and on 2026-10-09 every account's
 * opening was worked out from the balance it had. A card that had been paid
 * before the first date came out of the second one opening at twice those
 * payments, owed. Its page read right, because it adds the transactions up;
 * the balance under it, and so the backup and Ask, did not.
 *
 * Said here rather than repaired once, because the wrong figure can come back:
 * from an old backup, or a device that has been asleep since October.
 */
export function openingOf(account: Settled): number | null {
  if (isCard(account)) return 0
  const { opening } = account
  return typeof opening === 'number' && Number.isFinite(opening) ? opening : null
}

/**
 * What one account should hold, and what it should have opened with, given
 * the ledger's total move on it.
 *
 * `opening` is the part of a balance no transaction explains - what the
 * account held when it was added. It is worked out once, from the balance as
 * it stands, and from then on the balance is worked out from it: an account
 * with no opening yet keeps its balance and gets one; an account with one gets
 * the balance it and the ledger add up to. A card always opens at nothing
 * (openingOf).
 *
 * @param moved  ledgerMoves for it; 0 for none
 */
export function settleAccount(
  account: Settled,
  moved = 0,
): { opening: number; balance: number; openingIsNew: boolean } {
  const opening = openingOf(account)
  if (opening == null) {
    const balance = roundMoney(Number(account.balance) || 0, account.currency)
    return { opening: roundMoney(balance - moved, account.currency), balance, openingIsNew: true }
  }
  return {
    opening,
    balance: roundMoney(opening + moved, account.currency),
    openingIsNew: false,
  }
}
