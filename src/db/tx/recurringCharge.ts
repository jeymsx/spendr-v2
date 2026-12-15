/** Posting a recurring bill's charge. Part of db/txHelpers.ts. */

import { applyBalanceEffect } from '@/db/balances'
import { chargeFor } from '@/db/bills'
import db, { UNSYNCED } from '@/db/db'
import { resolveBillShares } from '@/features/logging/lib/splitModes'
import { advanceNextDate } from '@/features/recurring/lib/recurring'

import { OverdrawError, checkOverdraw } from './overdraw'
import { postRecurringTransfer } from './recurringTransfer'

import type { Recurring, Transaction } from '@/types'

/**
 * Post one occurrence of a recurring bill: write the charge, apply the balance
 * effect, and advance nextDate — all inside one transaction, so a failure can't
 * leave the bill advanced without a matching charge.
 *
 * Both the Dashboard widget and the Recurring page call this. They previously
 * had their own copies and had drifted: the Dashboard's transaction scope left
 * out db.balances, which applyBalanceEffect writes to, so Dexie rejected every
 * post from the home screen and rolled the whole thing back. Its copy also
 * stored a date-only string instead of a full ISO timestamp, and omitted the
 * `payment` field.
 *
 * @returns the new nextDate
 */
export async function postRecurringCharge(
  rec: Recurring,
  { allowOverdraw = false }: { allowOverdraw?: boolean } = {},
): Promise<{ nextDate: string; tx: Transaction | null | undefined; alreadyPaid?: boolean }> {
  /* A recurring transfer moves money between two of your accounts rather
     than charging one, so it has its own writer. Routed here so every "Post
     now" that already calls this - the detail page, Home, the desktop list -
     does the right thing with one. */
  if (rec?.type === 'transfer') return postRecurringTransfer(rec, { allowOverdraw })

  /* Income that arrives on a schedule - a salary - posts as an inflow, and
     has nothing to overdraw and nobody to split it with. */
  const income = rec?.type === 'inflow'
  const kind = income ? 'inflow' : 'expense'

  /* A due date already paid - here, or on another device whose charge has
     arrived (db/bills.ts) - is not paid again: the bill moves on instead, and
     the caller says so. Checked first, so an overdraw warning is never shown
     for a payment that would not be made. */
  const advanced = advanceNextDate(rec.nextDate, rec.frequency, rec.dueDay, rec.semiDays)
  if (await chargeFor(rec)) {
    await db.recurring.update(rec.id!, { nextDate: advanced })
    return { nextDate: advanced, tx: null, alreadyPaid: true }
  }

  /* The overdraw check lives here rather than in the caller because it has to
     happen inside the same decision as the write. There IS a review sheet in
     front of this now, but it shows what the charge is, not whether the
     account can take it - and a balance can change between the two. Callers
     surface OverdrawError as a sheet and retry with allowOverdraw. */
  if (!allowOverdraw && !income) {
    const over = await checkOverdraw(rec.account, rec.amount)
    if (over) throw new OverdrawError(over.name, over.balance ?? 0, rec.amount)
  }

  const nowISO = new Date().toISOString()
  /* dueDay, so a bill due on the 31st goes Feb 28, then Mar 31 - not 28 for
     good after its first short month. */
  const newNextDate = advanceNextDate(rec.nextDate, rec.frequency, rec.dueDay, rec.semiDays)

  /* Returned to the caller so it can offer an Undo. deleteTxGroup already
     reverses everything this does - the balance, the row, and the bill's
     nextDate via recurringPrevDate below - so undoing a post needs no new
     code, only the row it wrote. */
  let addedId: number | null = null

  let alreadyPaid = false
  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.recurring], async () => {
    // Again, inside the write: a double tap must not post twice.
    if (await chargeFor(rec)) {
      alreadyPaid = true
      await db.recurring.update(rec.id!, { nextDate: newNextDate })
      return
    }
    addedId = await db.transactions.add({
      txId: crypto.randomUUID(),
      type: kind,
      amount: rec.amount,
      description: rec.name,
      category: rec.category,
      payment: rec.account,
      account: rec.account,
      date: nowISO,
      synced: UNSYNCED,
      updatedAt: nowISO,
      recurringId: rec.id,
      /* And the bill's STABLE id, which is the one that survives.
         recurringId is a local Dexie key: it changes if the bill is deleted
         and re-made, and it is never sent to Supabase - so on any device that
         got its transactions from a pull, it is simply absent. See 017. */
      recurringSyncId: rec.syncId ?? null,
      recurringPrevDate: rec.nextDate,
    })
    await applyBalanceEffect({ type: kind, amount: rec.amount, account: rec.account, date: nowISO })
    await db.recurring.update(rec.id!, { nextDate: newNextDate })
  })

  if (alreadyPaid) return { nextDate: newNextDate, tx: null, alreadyPaid: true }
  const tx = addedId ? await db.transactions.get(addedId) : null
  if (income) return { nextDate: newNextDate, tx }

  /* A bill that is shared opens its receivables the moment it posts.
 
     This is the case that made bills need splits at all: a subscription is
     the same division every month, and re-entering it twelve times a year is
     a chore with a UI on it. The split is stored as what was TYPED - a mode
     and some values - so it re-resolves against this month's amount rather
     than against whatever the price was when it was set up.
 
     Outside the transaction above for the same reason AddExpense does it:
     that block does not name `debts`, and widening its scope would make the
     charge itself fail if a receivable did. The charge is the fact. */
  if (tx?.txId) {
    const owed = resolveBillShares(rec, rec.amount)
    for (const person of owed) {
      await db.debts.add({
        name: person.name,
        contact: person.name,
        amount: person.amount,
        amountPaid: 0,
        type: 'owed_to_me',
        dueDate: null,
        notes: rec.name,
        createdAt: nowISO,
        sourceTxId: tx.txId,
        sourceCategory: rec.category,
        synced: UNSYNCED,
        updatedAt: nowISO,
      })
    }
  }

  return { nextDate: newNextDate, tx }
}
