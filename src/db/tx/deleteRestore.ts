/** Deleting a transaction with everything tied to it, and bringing it back. Part of db/txHelpers.ts. */

import { applyBalanceEffect, reverseBalanceEffect } from '@/db/balances'
import { chargeFor } from '@/db/bills'
import db, { UNSYNCED } from '@/db/db'
import { unfoldLoanPayment, loanPairOf } from '@/features/accounts/lib/loans'
import { advanceNextDate } from '@/features/recurring/lib/recurring'
import { isInstallmentRow, findInstallmentGroup } from '@/features/transactions/lib/installments'
import { isFeeOf } from '@/features/transactions/lib/transferFee'
import { deleteDebtRemote } from '@/sync/sync'

import type { DeletionJournal, MetaRow, Transaction } from '@/types'

export type { DeletionJournal }

/**
 * Undo a transaction deletion, reversing everything the delete did: re-insert
 * the row, re-apply its balance effect, roll the recurring bill it came from
 * forward again, and drop the sync tombstone.
 *
 * The txId is preserved deliberately. Supabase upserts transactions on
 * (user_id, tx_id), so pushing the restored row recreates the original remote
 * row rather than a duplicate — and that holds whether or not a sync has
 * already deleted it. Nothing here needs the network.
 *
 * Safe to call more than once: if the row is already back it returns false
 * without touching anything, so a double-tapped Undo cannot double-apply the
 * balance.
 *
 * @returns true if this call restored it, false if it was already present.
 */
export async function restoreDeletedTx(tx: Transaction): Promise<boolean> {
  if (!tx) return false
  let restored = false

  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.recurring, db.meta], async () => {
    // Idempotence guard — by local id and by txId, since either could
    // identify an already-restored row.
    if (tx.id != null && (await db.transactions.get(tx.id))) return
    if (tx.txId && (await db.transactions.where('txId').equals(tx.txId).first())) return

    // Keeps the original id and txId; marked unsynced so the next push
    // recreates the remote row.
    await db.transactions.add({
      ...tx,
      synced: UNSYNCED,
      updatedAt: new Date().toISOString(),
    })
    await applyBalanceEffect(tx)

    // The delete rolled this bill's nextDate back to the posted date; roll it
    // forward again — but only if nothing else has moved it since, so a bill
    // re-posted in the meantime isn't clobbered.
    if (tx.recurringPrevDate) {
      const rec = await billOf(tx)
      if (rec && rec.nextDate === tx.recurringPrevDate) {
        await db.recurring.update(rec.id!, {
          nextDate: advanceNextDate(tx.recurringPrevDate, rec.frequency, rec.dueDay, rec.semiDays),
        })
      }
    }

    // Critical: leaving the tombstone in place would make the next sync
    // delete the row we just restored.
    if (tx.txId) {
      const meta = (await db.meta.get('deletedTxIds')) as MetaRow<string[]> | undefined
      const list = meta?.value ?? []
      if (list.includes(tx.txId)) {
        await db.meta.put({
          key: 'deletedTxIds',
          value: list.filter((id: string) => id !== tx.txId),
        })
      }
    }

    restored = true
  })

  return restored
}

/** The bill a charge paid: by its stable id first, since a row number is only this device's own. */
async function billOf(tx: Transaction) {
  return (
    (tx.recurringSyncId ? await db.recurring.where('syncId').equals(tx.recurringSyncId).first() : null) ??
    (tx.recurringId ? await db.recurring.get(tx.recurringId) : null)
  )
}

/**
 * Make bills due again for the charges just deleted, the latest first.
 *
 * Only a bill standing one step past what the charge paid: deleting a charge
 * from months ago, or one of two for the same date, says nothing about what is
 * due now, and used to leave the bill overdue since then.
 */
async function unpayBills(charges: Transaction[]) {
  const latestFirst = charges
    .filter(t => t.recurringPrevDate && (t.recurringId || t.recurringSyncId))
    .sort((a, b) => b.recurringPrevDate!.localeCompare(a.recurringPrevDate!))
  for (const tx of latestFirst) {
    const due = tx.recurringPrevDate!
    const rec = await billOf(tx)
    if (!rec || rec.nextDate !== advanceNextDate(due, rec.frequency, rec.dueDay, rec.semiDays)) continue
    if (await chargeFor(rec, due)) continue
    await db.recurring.update(rec.id!, { nextDate: due })
  }
}

/**
 * Delete several transactions as one unit — used for installment plans, where
 * removing a single month would leave a broken schedule behind.
 *
 * Everything happens in one Dexie transaction, so a failure part-way cannot
 * leave some months deleted and others not. Tombstones are merged in the same
 * write, so the next sync removes exactly this set remotely.
 *
 * `journal`, when given, is told everything the deletion did - the rows as
 * they were, and each change it made to a debt - so Recently deleted can put
 * it all back (db/trash.ts).
 */
export async function deleteTxGroup(txs: Transaction[], journal?: DeletionJournal) {
  // Stored rows only: a list's drawn row (a folded loan payment, a plan drawn whole) is unfolded first.
  const list = await expandDeletion((txs ?? []).filter(Boolean).map(t => unfoldLoanPayment(t)))
  if (!list.length) return 0
  if (journal) journal.txs.push(...list.map(t => ({ ...t })))

  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.recurring, db.meta, db.debts], async () => {
    const meta = (await db.meta.get('deletedTxIds')) as MetaRow<string[]> | undefined
    const tombstones = new Set(meta?.value ?? [])

    for (const tx of list) {
      if (tx.txId) tombstones.add(tx.txId)
      await reverseBalanceEffect(tx)
      await db.transactions.delete(tx.id!)
      /* A settlement puts money back and marks rows paid. Deleting it has
           to do both in reverse, or the money returns and the debt stays
           settled - somebody owes you again and nothing on the debts page
           says so. `settles` is written by settleWithPerson precisely so
           this is possible; before it existed the two writes had nothing
           joining them. */
      for (const part of tx.settles ?? []) {
        /* syncId first, because it is the one that survives a restore and a
             second device; the local id is the fast path for the row this
             very device wrote. */
        const d =
          (part.syncId ? await db.debts.where('syncId').equals(part.syncId).first() : null) ??
          (part.id ? await db.debts.get(part.id) : null)
        if (!d) continue
        const was = d.amountPaid ?? 0
        const amountPaid = Math.max(0, Math.round((was - (part.delta ?? 0)) * 100) / 100)
        await db.debts.update(d.id!, { amountPaid })
        journal?.paid.push({ id: d.id, syncId: d.syncId ?? null, delta: Math.round((was - amountPaid) * 100) / 100 })
      }

      /* And the credit row it opened, if paying more than was owed left
           one. That row is not history - it is the leftover of this exact
           payment, so it goes with it. */
      if (tx.creditSyncId || tx.creditDebtId) {
        const credit =
          (tx.creditSyncId ? await db.debts.where('syncId').equals(tx.creditSyncId).first() : null) ??
          (tx.creditDebtId ? await db.debts.get(tx.creditDebtId) : null)
        if (credit) {
          journal?.debts.push({ ...credit })
          await db.debts.delete(credit.id!)
          await deleteDebtRemote(null, credit.id!, credit.syncId)
        }
      }
    }

    /* A receivable this purchase OPENED, once the purchase is gone.
         Whether it should go too turns on one question: has any money moved
         against it?

         NOTHING PAID - it goes. The row exists only because you split this
         expense, so deleting the expense is saying the expense never
         happened, and a share of something that never happened is not a
         debt. Keeping it stranded a number on the debts page that no screen
         explains and nothing can close, which is what this used to do.

         SOMETHING PAID - it stays, unhooked. Now there is real history: they
         handed you money, and that is true whatever became of the purchase.
         Left pointing at a deleted row it would be unsettleable, because
         settleWithPerson routes through postRefund and postRefund refuses to
         refund a purchase that is gone. So the link is cut and the balance
         survives, to be settled or deleted by hand. */
    /* Filtered in JS, not with where(): sourceTxId is a plain property with
         no Dexie index, and where() on an unindexed key throws. A first
         version caught that and carried on, which is the worst outcome - the
         unhooking silently never happened and nothing said so. */
    const gone = new Set(list.map(t => t.txId).filter(Boolean))
    if (gone.size) {
      const stamp = new Date().toISOString()
      for (const d of await db.debts.toArray()) {
        if (!d.sourceTxId || !gone.has(d.sourceTxId)) continue
        if ((d.amountPaid ?? 0) <= 0.005) {
          journal?.debts.push({ ...d })
          await db.debts.delete(d.id!)
          await deleteDebtRemote(null, d.id!, d.syncId)
        } else {
          journal?.unhooked.push({ id: d.id, syncId: d.syncId ?? null, sourceTxId: d.sourceTxId })
          await db.debts.update(d.id!, { sourceTxId: null, updatedAt: stamp })
        }
      }
    }

    await unpayBills(list)
    await db.meta.put({ key: 'deletedTxIds', value: [...tombstones] })
  })

  return list.length
}

/* What a deletion did, for putting it back: DeletionJournal, declared with
   the row types (src/types/rows.ts) because Recently deleted stores it whole. */

/** An empty journal. */
export function newJournal(): DeletionJournal {
  return { txs: [], debts: [], unhooked: [], paid: [] }
}

/**
 * Everything that has to go with what you asked to delete.
 *
 * ── Why this is not the caller's job ──
 *
 * Some rows in this app are meaningless on their own, and they were being left
 * behind. Found by trying to break it rather than by using it:
 *
 *   A REFUND of a purchase that no longer exists is not a transaction, it is
 *   a negative expense nothing explains. It keeps moving the balance and keeps
 *   reducing a category, and there is no screen that will ever show you why.
 *
 *   A LEG of a split is worse, because it looks fine. Delete one leg of a
 *   1,000 purchase split 600/400 and the ledger says 400 while 1,000 genuinely
 *   left the account. Nothing is red, no total looks wrong on that row, and
 *   the account is quietly out by 600.
 *
 * Installments already solved this at the CALL SITE - TxDetailSheet expands
 * the plan before handing it over. That works and it is the wrong place: it
 * has to be repeated by every caller, and the two new shapes were added
 * without anybody repeating it. Doing it here means there is one answer.
 *
 * Ids are de-duplicated, so passing a whole group in is harmless.
 */
async function expandDeletion(list: Transaction[]): Promise<Transaction[]> {
  if (!list.length) return list
  const byId = new Map(list.map(t => [t.id, t]))
  const all = await db.transactions.toArray()

  for (const tx of list) {
    if (tx.txId) {
      for (const r of all) {
        if (r.refundOf === tx.txId && !byId.has(r.id)) byId.set(r.id, r)
      }
    }
    if (tx.splitId) {
      for (const leg of all) {
        if (leg.splitId === tx.splitId && !byId.has(leg.id)) byId.set(leg.id, leg)
      }
    }
    /* An installment plan is one purchase: a payment of it goes with every
       other, as the sheet's "Delete whole plan" already said. */
    if (isInstallmentRow(tx)) {
      for (const r of findInstallmentGroup(tx, all)) if (!byId.has(r.id)) byId.set(r.id, r)
    }
    // A loan payment's principal and its interest: one payment, two rows.
    const pair = loanPairOf(tx, all)
    if (pair && !byId.has(pair.id)) byId.set(pair.id, pair)
    /* A transfer's fee, which the form wrote beside it (features/transactions/lib/transferFee.ts):
       deleting the transfer left the fee behind, still spent, on an account
       the money no longer came from. */
    if (tx.type === 'transfer') {
      for (const r of all) {
        if (isFeeOf(r, tx) && !byId.has(r.id)) byId.set(r.id, r)
      }
    }
  }

  return [...byId.values()]
}

/**
 * Undo a group deletion. Restores whatever is still missing and reports the
 * count, so a double-tapped Undo is harmless — rows already back are skipped
 * by restoreDeletedTx's own guard.
 */
export async function restoreDeletedTxs(txs: Transaction[]) {
  let restored = 0
  for (const tx of txs ?? []) {
    if (await restoreDeletedTx(tx)) restored++
  }
  return restored
}
