import { applyBalanceEffects } from '@/db/balances'
import db, { UNSYNCED } from '@/db/db'
import { deleteTxGroup } from '@/db/txHelpers'
import { tagFields } from '@/features/tags/lib/tags'
import { receivedLeg } from '@/features/transactions/lib/transferLegs'

import { categoryOf, missing } from './entry'

import type { ToLog } from './entry'
import type { Category, Transaction, TripRow } from '@/types'

/**
 * Logging a whole list at once: the same rows and the same balance moves the
 * add forms make, in one database transaction, so either all of it is logged
 * or none of it is - and one Undo takes all of it back.
 */

type NewRow = Transaction & { txId: string }

/**
 * The rows a list writes, for the entries that are ready.
 *
 * @param day  YYYY-MM-DD, for the ones that give none
 */
export function rowsFor(
  entries: ToLog[],
  {
    day,
    categories,
    trips = [],
    now = new Date(),
  }: { day: string; categories: Category[]; trips?: readonly TripRow[]; now?: Date },
): NewRow[] {
  const updatedAt = now.toISOString()
  const at = (date: string, nth: number) => {
    const [y, m, d] = date.split('-').map(Number)
    /* A second apart and going back, so the list reads in the order the note
       did: a day's transactions are drawn newest first. */
    return new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds() - nth).toISOString()
  }
  const out: NewRow[] = []
  entries.forEach((e, i) => {
    if (e.skip || missing(e)) return
    const base = { txId: crypto.randomUUID(), date: at(e.day ?? day, i), synced: UNSYNCED, updatedAt }
    if (e.type !== 'transfer') {
      out.push({
        ...base,
        type: e.type,
        amount: e.amount!,
        description: e.what,
        category: categoryOf(e, categories),
        account: e.account!,
        ...(e.tags?.length ? tagFields(e.tags, trips) : {}),
      })
      return
    }
    const legs = { fromAccount: e.account!, toAccount: e.toAccount! }
    const { toAmount, toCurrency } = receivedLeg({ type: 'transfer', amount: e.amount!, ...legs })
    out.push({
      ...base,
      type: 'transfer',
      amount: e.amount!,
      ...(toCurrency ? { toAmount, toCurrency } : {}),
      ...legs,
    })
    if (!e.fee) return
    out.push({
      ...base,
      txId: crypto.randomUUID(),
      type: 'expense',
      amount: e.fee,
      description: `Transfer fee · ${legs.fromAccount} → ${legs.toAccount}`,
      category: 'Transfer Fee',
      account: legs.fromAccount,
    })
  })
  return out
}

/** Writes them, and moves every account once for all of its rows. */
export async function saveRows(rows: NewRow[]): Promise<void> {
  if (!rows.length) return
  await db.transaction('rw', [db.transactions, db.accounts, db.balances, db.categories], async () => {
    // The transfer form makes this category the first time there is a fee (Transfer.tsx).
    if (rows.some(r => r.category === 'Transfer Fee')) {
      const there = await db.categories.where('name').equals('Transfer Fee').first()
      // design-ok: the colour stored on the category, as Transfer.tsx seeds it; data, not a meaning.
      if (!there)
        await db.categories.add({ name: 'Transfer Fee', icon: '💸', color: '#f59e0b', type: 'expense', budget: 0 })
    }
    await db.transactions.bulkAdd(rows)
    await applyBalanceEffects(rows)
  })
}

/** Undo: the rows as they are now, in case one was changed since. */
export async function unsaveRows(rows: NewRow[]): Promise<void> {
  const there = await db.transactions
    .where('txId')
    .anyOf(rows.map(r => r.txId))
    .toArray()
  if (there.length) await deleteTxGroup(there)
}

/**
 * The first account the list would take below zero, as checkOverdraw says it
 * for one expense. The money it puts in is not counted: which came first is
 * not in the note.
 */
export function overdrawnBy(
  rows: Transaction[],
  accounts: Array<{ name?: string; type?: string; balance?: number }>,
): { name: string; balance: number; amount: number } | null {
  const out = new Map<string, number>()
  for (const r of rows) {
    const from = r.type === 'transfer' ? r.fromAccount : r.type === 'expense' ? r.account : null
    if (from) out.set(from, (out.get(from) ?? 0) + (r.amount ?? 0))
  }
  for (const [name, sum] of out) {
    const amount = Math.round(sum * 100) / 100
    const a = accounts.find(x => x.name === name)
    if (!a || a.type === 'credit' || a.type === 'loan') continue
    if (amount > (a.balance ?? 0)) return { name, balance: a.balance ?? 0, amount }
  }
  return null
}
