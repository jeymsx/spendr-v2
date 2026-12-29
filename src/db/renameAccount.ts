/**
 * An account's new name, carried to everything that finds it by name.
 *
 * The one list of those places, because two things need it: the edit form when
 * an account is renamed here, and the sync when one was renamed on another
 * device (sync/push.ts followRename). They had a list each, and the second one
 * was short: a bill, a goal or a sub-account added offline stayed on a name
 * that no longer existed.
 */

import db, { UNSYNCED } from './db'

import type { Transaction } from '@/types'

const TX_FIELDS = ['account', 'fromAccount', 'toAccount'] as const

/** A transaction with the account's new name wherever it had the old one. */
function renamed(t: Transaction, from: string, to: string): Transaction {
  const patch: Partial<Transaction> = {}
  for (const f of TX_FIELDS) if (t?.[f] === from) patch[f] = to
  // What a bill's charge was paid with: a label, but the CSV prints it.
  if (Object.keys(patch).length && t.payment === from) patch.payment = to
  return { ...t, ...patch }
}

/**
 * Follow an account's rename through the ledger: every transaction that names
 * it, as the account or either end of a transfer.
 *
 * Each row is stamped as changed. Transactions carry no updating hook - they
 * are identified by txId rather than syncId, and only the synced tables get
 * one (db/db.ts) - so a bare `{ account: newName }` update left the row marked
 * as already pushed, and the rename never reached another device: they kept
 * the old name on every transaction and the account's history split in two.
 *
 * Run it inside the caller's transaction, after the account itself is renamed.
 */
export async function renameAccountInTransactions(oldName: string, newName: string, nowIso = new Date().toISOString()) {
  for (const field of TX_FIELDS) {
    const rows = await db.transactions.where(field).equals(oldName).toArray()
    for (const tx of rows) {
      await db.transactions.update(tx.id!, {
        [field]: newName,
        ...(tx.payment === oldName ? { payment: newName } : {}),
        synced: UNSYNCED,
        updatedAt: nowIso,
      })
    }
  }
}

/** The tables renameAccountElsewhere writes to, for the transaction it is run in. */
export const renameTables = () => [db.accounts, db.goals, db.recurring, db.templates, db.trash]

/**
 * And through everything else that names it: the accounts grouped under it,
 * the goals it funds, the bills and transfers on it, the templates, and the
 * copies Recently deleted keeps, which would come back on the old name.
 *
 * ── What each row is stamped with ──
 *
 * Renamed here, they are edits like any other, stamped now. Followed from
 * another device, they are stamped one millisecond after what they already say:
 * enough to be sent, if this device is the only one that has them, and never
 * enough to beat a change to the same row that is still on its way here.
 *
 * Run it inside the caller's transaction.
 *
 * @param followed  the rename was made on another device
 */
export async function renameAccountElsewhere(from: string, to: string, { followed = false } = {}) {
  const now = new Date().toISOString()
  const stamp = (was?: string | null) => {
    const at = followed && was ? Date.parse(was) : NaN
    return Number.isFinite(at) ? new Date(at + 1).toISOString() : now
  }

  for (const a of await db.accounts.where('parentName').equals(from).toArray()) {
    await db.accounts.update(a.id!, { parentName: to, updatedAt: stamp(a.updatedAt) })
  }
  /* `accounts` is a multi-entry index, so where().equals() finds the goals
     holding this name without scanning the table - see the v9 comment in
     db/db.ts. Missing these would leave a goal pointing at an account that no
     longer exists, and it would silently read as ₱0 funded. */
  for (const g of await db.goals.where('accounts').equals(from).toArray()) {
    await db.goals.update(g.id!, {
      accounts: (g.accounts ?? []).map(n => (n === from ? to : n)),
      updatedAt: stamp(g.updatedAt),
      synced: UNSYNCED,
    })
  }
  /* Left behind, a bill kept paying from an account that no longer existed -
     Rent posted against "BPI" after BPI became "BPI Payroll", moving no balance
     at all. A recurring transfer's destination too, which is not indexed: the
     table is small. */
  for (const r of await db.recurring.filter(r => r.account === from || r.toAccount === from).toArray()) {
    await db.recurring.update(r.id!, {
      ...(r.account === from ? { account: to } : {}),
      ...(r.toAccount === from ? { toAccount: to } : {}),
      updatedAt: stamp(r.updatedAt),
    })
  }
  for (const t of await db.templates.filter(t => TX_FIELDS.some(f => t[f] === from)).toArray()) {
    await db.templates.update(t.id!, {
      ...Object.fromEntries(TX_FIELDS.filter(f => t[f] === from).map(f => [f, to])),
      updatedAt: stamp(t.updatedAt),
    })
  }
  for (const e of await db.trash.toArray()) {
    const txs = Array.isArray(e.txs) ? e.txs : []
    if (!txs.some(t => TX_FIELDS.some(f => t?.[f] === from))) continue
    // Marked as not sent: Recently deleted goes up by that mark, not by its stamp (trashIsUnsent).
    await db.trash.update(e.id!, {
      txs: txs.map(t => renamed(t, from, to)),
      updatedAt: stamp(e.updatedAt ?? e.deletedAt),
      synced: UNSYNCED,
    })
  }
}
