/** Overdraw: the error, and the check before a write. Part of db/txHelpers.ts. */

import db from '@/db/db'

/** Thrown when a spend would take a non-credit account below zero. */
export class OverdrawError extends Error {
  declare account: string
  declare balance: number
  declare amount: number

  constructor(account: string, balance: number, amount: number) {
    super(`Insufficient balance in ${account}`)
    this.name    = 'OverdrawError'
    this.account = account
    this.balance = balance
    this.amount  = amount
  }
}

/**
 * Returns the account row when spending `amount` from it would overdraw it,
 * otherwise null. Credit accounts are exempt — they're bounded by their limit,
 * which getCreditStatus tracks, not by a stored balance. So are loans: their
 * balance is what you owe, stored negative, and drawing on one is borrowing
 * more, not overdrawing.
 */
export async function checkOverdraw(accountName: string | null | undefined, amount: number) {
  if (!accountName || !(amount > 0)) return null
  const acct = await db.accounts.where('name').equals(accountName).first()
  if (!acct || acct.type === 'credit' || acct.type === 'loan') return null
  if (amount <= (acct.balance ?? 0)) return null
  return acct
}
