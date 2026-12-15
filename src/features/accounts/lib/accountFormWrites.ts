/** What the account form writes when an account is saved over or deleted. Part of ../components/form/AccountFormSheet.tsx. */

import { renameAccountInTransactions, recordCardOwed } from '@/db/accountWrites'
import db, { UNSYNCED } from '@/db/db'
import { deleteTxGroup } from '@/db/txHelpers'
import { CORRECTION_DESC, isAdjustment } from '@/features/transactions/lib/flows'
import { nameKey } from '@/shared/lib/nameKey'

import type { Account, Transaction } from '@/types'

/**
 * Whether another account already has this name.
 *
 * @param cleanName the name as it will be saved
 * @param isEdit whether an existing account is being edited
 * @param account the account being edited, if any
 */
export async function nameTakenByAnother(cleanName: string, isEdit: boolean, account: Account | null | undefined) {
  /* One name, one account. The New account flow always refused a name
     already in use, and editing did not: renaming Piggy Bank to "Cash"
     gave two accounts called Cash, and because every transaction, bill and
     balance finds its account BY NAME, the two shared one ledger - and
     renaming it back carried Cash's whole history away with it. Case,
     spaces and invisible characters do not make a name different. Renaming
     an account to its own name in another case is still fine - nothing
     else holds the name - and so is saving one whose name did not change,
     which must not start failing because of a twin made before this check. */
  if (!(isEdit && cleanName === String(account!.name ?? ''))) {
    const key = nameKey(cleanName)
    const taken = (await db.accounts.toArray()).some(a => (!isEdit || a.id !== account!.id) && nameKey(a.name) === key)
    if (taken) return true
  }
  return false
}

/**
 * Saves an edited account: the row, everything that names it if it was
 * renamed, and any balance or owed correction, all in one transaction.
 *
 * @param p.id the account's id
 * @param p.oldName what it was called when the form opened
 * @param p.cleanName what it is called now
 * @param p.data the row from buildAccountRow
 * @param p.adjustDiff the balance correction to write, or zero
 * @param p.newBal the balance the field asks for, written with a correction
 * @param p.owedChange the owed correction to write on a card, or zero
 * @param p.currency the account's currency
 */
export async function saveAccountEdit({
  id,
  oldName,
  cleanName,
  data,
  adjustDiff,
  newBal,
  owedChange,
  currency,
}: {
  id: number
  oldName: string
  cleanName: string
  data: Account
  adjustDiff: number
  newBal: number
  owedChange: number
  currency: string
}) {
  await db.transaction(
    'rw',
    [db.accounts, db.balances, db.transactions, db.goals, db.recurring, db.templates, db.trash],
    async () => {
      await db.accounts.update(id, data)
      if (oldName !== cleanName) {
        // Migrate balance record
        const bal = await db.balances.get(oldName)
        if (bal) {
          await db.balances.delete(oldName)
          await db.balances.put({ account: cleanName, balance: bal.balance })
        }
        /* Migrate transaction references - stamped as changed, so the
         rename syncs (db/accountWrites.ts renameAccountInTransactions). */
        await renameAccountInTransactions(oldName, cleanName)
        // Update children's parentName reference
        await db.accounts.where('parentName').equals(oldName).modify({ parentName: cleanName })
        // Goals name their funding accounts. `accounts` is a multi-entry
        // index, so where().equals() finds the goals holding this name
        // without scanning the table - see the v9 comment in db/db.ts.
        // Missing this would leave a goal pointing at an account that no
        // longer exists, and it would silently read as ₱0 funded.
        const linked = await db.goals.where('accounts').equals(oldName).toArray()
        for (const g of linked) {
          await db.goals.update(g.id!, {
            accounts: (g.accounts ?? []).map(n => (n === oldName ? cleanName : n)),
            updatedAt: new Date().toISOString(),
            synced: 0,
          })
        }
        /* And everything else that names it. Left behind, a bill kept
         paying from an account that no longer existed - Rent posted
         ₱12,000 against "BPI" after BPI became "BPI Payroll", moving
         no balance at all - and a template did the same. Recently
         deleted keeps copies of rows too; put back, they would land on
         the old name. */
        await db.recurring.where('account').equals(oldName).modify({ account: cleanName })
        // A recurring transfer's destination too. Not indexed: the table is small.
        await db.recurring.filter(r => r.toAccount === oldName).modify({ toAccount: cleanName })
        for (const field of ['account', 'fromAccount', 'toAccount']) {
          await db.templates
            .where(field)
            .equals(oldName)
            .modify({ [field]: cleanName })
        }
        const rename = (t: Transaction) => ({
          ...t,
          ...(t?.account === oldName ? { account: cleanName } : {}),
          ...(t?.fromAccount === oldName ? { fromAccount: cleanName } : {}),
          ...(t?.toAccount === oldName ? { toAccount: cleanName } : {}),
        })
        for (const e of await db.trash.toArray()) {
          const txs = Array.isArray(e.txs) ? e.txs : []
          if (!txs.some(t => t?.account === oldName || t?.fromAccount === oldName || t?.toAccount === oldName)) continue
          await db.trash.update(e.id!, { txs: txs.map(rename) })
        }
      }

      /* The balance correction, inside the same transaction as the rename
       above and deliberately after it: the rename has already moved
       every row onto cleanName, so this one is written against the name
       the account now has rather than the one it had when the form
       opened. Either both land or neither does.

       The row is an ordinary inflow or expense, not a special kind:
       the balance IS the ledger, so the only honest way to change it is
       to add the movement that explains the difference. `adjust` says
       it is a correction, which keeps it out of income and spending
       (features/transactions/lib/flows.ts) while it still moves the balance and net worth. */
      if (adjustDiff !== 0) {
        const now = new Date()
        const nowISO = now.toISOString()
        await db.transactions.add({
          txId: crypto.randomUUID(),
          type: adjustDiff > 0 ? 'inflow' : 'expense',
          date: nowISO,
          description: CORRECTION_DESC,
          category: adjustDiff > 0 ? 'Income' : 'Others',
          account: cleanName,
          amount: Math.abs(adjustDiff),
          adjust: 'correction',
          synced: UNSYNCED,
          updatedAt: nowISO,
        })
        await db.accounts.update(id, { balance: newBal, updatedAt: nowISO })
        await db.balances.put({ account: cleanName, balance: newBal })
      }

      /* A card has no balance to type over: what it owes is its charges
       against its payments. Changing "Amount owed now" writes the
       difference as a correction on the card, the same row New account
       and setup write for what a card already owes. */
      if (owedChange !== 0) await recordCardOwed(cleanName, owedChange, currency)
    },
  )
}

/* An investment's value updates only mean something while it exists - its
   opening value is one, so without this a new investment could never be
   deleted at all. They go with it; anything else still blocks. */
/** @param account the account being deleted, if any */
export const valueRowsOf = async (account: Account | null | undefined) =>
  account?.type === 'investment'
    ? (await db.transactions.where('account').equals(account.name).toArray()).filter(isAdjustment)
    : []

/**
 * What stands in the way of deleting an account: its sub-accounts, the
 * number of transactions it still has, or nothing.
 *
 * @param account the account to delete
 */
export async function deleteBlockOf(account: Account): Promise<'sub-accounts' | number | null> {
  const byAcct =
    (await db.transactions.where('account').equals(account.name).count()) - (await valueRowsOf(account)).length
  const byFrom = await db.transactions.where('fromAccount').equals(account.name).count()
  const byTo = await db.transactions.where('toAccount').equals(account.name).count()
  const txTotal = byAcct + byFrom + byTo
  // Also block if this account has sub-accounts
  const childCount = await db.accounts.where('parentName').equals(account.name).count()
  return childCount > 0 ? `sub-accounts` : txTotal > 0 ? txTotal : null
}

/**
 * Deletes an account on this device: its investment value rows, the row
 * itself, its place in any goal and its balance.
 *
 * @param account the account to delete
 */
export async function deleteAccountLocal(account: Account) {
  const valueRows = await valueRowsOf(account)
  if (valueRows.length) await deleteTxGroup(valueRows)
  await db.transaction('rw', [db.accounts, db.balances, db.goals], async () => {
    await db.accounts.delete(account.id!)
    // Unhook it from any goal it was funding, so no goal is left
    // pointing at an account that is gone.
    const linked = await db.goals.where('accounts').equals(account.name).toArray()
    for (const g of linked) {
      await db.goals.update(g.id!, {
        accounts: (g.accounts ?? []).filter(n => n !== account.name),
        updatedAt: new Date().toISOString(),
        synced: 0,
      })
    }
    await db.balances.delete(account.name)
  })
}
