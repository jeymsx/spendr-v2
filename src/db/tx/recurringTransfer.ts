/** Making a recurring transfer, and skipping one. Part of db/txHelpers.ts. */

import { applyBalanceEffect } from '@/db/balances'
import { chargeFor } from '@/db/bills'
import db, { UNSYNCED } from '@/db/db'
import { advanceNextDate } from '@/features/recurring/lib/recurring'
import { receivedLeg } from '@/features/transactions/lib/transferLegs'

import { OverdrawError, checkOverdraw } from './overdraw'

import type { Recurring, Transaction } from '@/types'

/** Thrown when a transfer cannot be written as it stands: no destination, or no rate. */
export class TransferSetupError extends Error {
  constructor(message: string) {
    super(message)
    this.name = 'TransferSetupError'
  }
}

/**
 * Move one occurrence of a recurring transfer: write the transfer row, move
 * both balances, and step the item's next date on, in one database
 * transaction, so it can never be moved on without the money moving too.
 *
 * It is a transfer row like the Transfer form writes: one row, from and to,
 * no category, so it is not spending and not income. It also carries the
 * item's ids and the date it was due (recurringId, recurringSyncId,
 * recurringPrevDate), exactly as a bill's charge does, which is what lets
 * db/bills.ts tell the date is done on every device and lets deleting the
 * row put the item back.
 *
 * `amount` is what leaves the from account, and may differ from the item's
 * own: the check sheet lets you move 8,000 this time instead of 10,000
 * without changing the plan.
 *
 * @returns the new next date, and the row written (null when that date was already done)
 */
export async function postRecurringTransfer(
  rec: Recurring,
  { amount = rec.amount, allowOverdraw = false }: { amount?: number; allowOverdraw?: boolean } = {},
): Promise<{ nextDate: string; tx: Transaction | null | undefined; alreadyPaid?: boolean }> {
  const from = rec.account
  const to = rec.toAccount
  /* Possible before 039 runs: a transfer made on another device arrives
     without where it goes. Refused rather than guessed. */
  if (!from || !to) throw new TransferSetupError('Pick where this transfer goes first.')
  if (from === to) throw new TransferSetupError('A transfer needs two different accounts.')
  if (!(amount > 0)) throw new TransferSetupError('Enter an amount to move.')

  const newNextDate = advanceNextDate(rec.nextDate, rec.frequency, rec.dueDay, rec.semiDays)
  if (await chargeFor(rec)) {
    await db.recurring.update(rec.id!, { nextDate: newNextDate })
    return { nextDate: newNextDate, tx: null, alreadyPaid: true }
  }

  /* Between two currencies, what arrives is estimated at today's rate, the
     way a template's transfer is (features/transactions/lib/transferLegs.ts);
     with no rate at all it is refused rather than written as the same number
     in two currencies. */
  const leg = receivedLeg({ fromAccount: from, toAccount: to, amount })
  if (!leg.ok) throw new TransferSetupError('There is no exchange rate between these accounts yet.')
  const received = leg.toAmount != null ? { toAmount: leg.toAmount, toCurrency: leg.toCurrency } : {}

  if (!allowOverdraw) {
    const over = await checkOverdraw(from, amount)
    if (over) throw new OverdrawError(over.name, over.balance ?? 0, amount)
  }

  const nowISO = new Date().toISOString()
  let addedId: number | null = null
  let alreadyPaid = false
  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.recurring], async () => {
    // Again, inside the write: a double tap must not move the money twice.
    if (await chargeFor(rec)) {
      alreadyPaid = true
      await db.recurring.update(rec.id!, { nextDate: newNextDate })
      return
    }
    addedId = await db.transactions.add({
      txId: crypto.randomUUID(),
      type: 'transfer',
      amount,
      ...received,
      description: rec.name,
      fromAccount: from,
      toAccount: to,
      date: nowISO,
      synced: UNSYNCED,
      updatedAt: nowISO,
      recurringId: rec.id,
      recurringSyncId: rec.syncId ?? null,
      recurringPrevDate: rec.nextDate,
    })
    await applyBalanceEffect({ type: 'transfer', amount, ...received, fromAccount: from, toAccount: to })
    await db.recurring.update(rec.id!, { nextDate: newNextDate })
  })

  if (alreadyPaid) return { nextDate: newNextDate, tx: null, alreadyPaid: true }
  const tx = addedId ? await db.transactions.get(addedId) : null
  return { nextDate: newNextDate, tx }
}

/**
 * Let one occurrence go by: the next date moves on and no money moves. For
 * the payday you kept the money where it was. Nothing is written to the
 * ledger, so there is nothing to undo but the date, which the caller holds.
 *
 * @returns the new next date
 */
export async function skipRecurring(rec: Recurring): Promise<string> {
  const next = advanceNextDate(rec.nextDate, rec.frequency, rec.dueDay, rec.semiDays)
  await db.recurring.update(rec.id!, { nextDate: next })
  return next
}
