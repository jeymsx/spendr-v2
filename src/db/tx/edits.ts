/** Editing a transaction: the row, a transfer's fee, its category, its account. Part of db/txHelpers.ts. */

import { reverseBalanceEffect, applyBalanceEffect } from '@/db/balances'
import db, { UNSYNCED } from '@/db/db'
import { feeDescription, isFormFeeDescription, TRANSFER_FEE } from '@/features/transactions/lib/transferFee'
import { repriceForEdit } from '@/shared/lib/money/fxContext'

import { deleteTxGroup } from './deleteRestore'

import type { Transaction } from '@/types'

/** A row and the category it was filed under, for an undo. */
export interface Filed {
  id: number
  category: Transaction['category']
}

/**
 * Change a transaction that already exists, and move the balance by the
 * DIFFERENCE rather than by the new figure.
 *
 * Reverse then apply, in that order and in one Dexie transaction. Anything
 * else has to special-case what changed: an amount that went up, an account
 * that moved, a transfer whose two legs swapped. Undoing the old row's whole
 * effect and applying the new one's is the same arithmetic for every one of
 * those, and it cannot drift because it never looks at what changed.
 *
 * txId is deliberately untouched. It is the identity other rows point at - a
 * refund's refundOf, a receivable's sourceTxId - so an edit that minted a new
 * one would orphan them silently.
 *
 * @param tx     the row as it is now
 * @param patch  the fields to change
 */
export async function updateTransaction(tx: Transaction, patch: Partial<Transaction>) {
  if (!tx?.id) throw new Error('There is nothing to update.')
  const id = tx.id
  /* With its pricing refreshed: the totals read baseAmount first, and an edit
     that left it at the old figure went on counting the old amount. */
  const next: Partial<Transaction> = {
    ...patch,
    ...repriceForEdit(tx, patch),
    updatedAt: new Date().toISOString(),
    synced: UNSYNCED,
  }

  await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
    await reverseBalanceEffect(tx)
    await applyBalanceEffect({ ...tx, ...next })
    await db.transactions.update(id, next)
  })

  return next
}

/**
 * A transfer's fee, after the transfer was edited: moved to the account the
 * money now leaves, renamed for the new route and re-dated with it, at the
 * new figure - added when there was none, deleted when it is set to nothing.
 * It used to stay behind on the old account, still titled with the old
 * route, and the edit form had no way to reach it.
 *
 * Found BEFORE the transfer is updated: the link is the old moment and the
 * old account (features/transactions/lib/transferFee.ts).
 *
 * @param fee       the fee row as it was, or null
 * @param transfer  the transfer as it is now
 * @param amount    the fee it should have
 */
export async function syncTransferFee(
  fee: Transaction | null,
  transfer: Transaction & { fromAccount: string; toAccount: string },
  amount: number,
) {
  const description = feeDescription(transfer.fromAccount, transfer.toAccount)
  if (fee && amount > 0) {
    return updateTransaction(fee, {
      amount,
      account: transfer.fromAccount,
      date: transfer.date,
      // A fee you renamed yourself keeps your words.
      // features/transactions/lib/transferFee types it as a string; a fee with no description has always been passed as it is.
      ...(isFormFeeDescription(fee.description as string) ? { description } : {}),
    })
  }
  if (fee) {
    await deleteTxGroup([fee])
    return null
  }
  if (!(amount > 0)) return null
  const now = new Date().toISOString()
  const row: Transaction = {
    txId: crypto.randomUUID(),
    type: 'expense',
    amount,
    description,
    category: TRANSFER_FEE,
    account: transfer.fromAccount,
    date: transfer.date,
    synced: UNSYNCED,
    updatedAt: now,
  }
  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.categories], async () => {
    if (!(await db.categories.where('name').equals(TRANSFER_FEE).first())) {
      await db.categories.add({ name: TRANSFER_FEE, icon: '💸', color: '#f59e0b', type: 'expense', budget: 0 })
    }
    await db.transactions.add(row)
    await applyBalanceEffect(row)
  })
  return row
}

/**
 * File rows under another category - the one-tap change from a list.
 *
 * Nothing but the category moves, so there is no balance to reverse and
 * reapply: one write per row, all or none, each stamped so the change
 * syncs. Returns what they were filed under before, for an undo.
 */
export async function recategorize(txs: Transaction[], category: string): Promise<Filed[]> {
  const before = txs.filter(t => t?.id != null).map(t => ({ id: t.id!, category: t.category }))
  const stamp = new Date().toISOString()
  await db.transaction('rw', db.transactions, async () => {
    for (const { id } of before) await db.transactions.update(id, { category, updatedAt: stamp, synced: UNSYNCED })
  })
  return before
}

/** Put rows back under the categories recategorize took them from. */
export async function refile(before: Filed[]) {
  const stamp = new Date().toISOString()
  await db.transaction('rw', db.transactions, async () => {
    for (const { id, category } of before)
      await db.transactions.update(id, { category, updatedAt: stamp, synced: UNSYNCED })
  })
}
