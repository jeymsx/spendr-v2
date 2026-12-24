import db, { UNSYNCED } from '@/db/db'
import { postSplitExpense, applyBalanceEffect } from '@/db/txHelpers'
import { advanceNextDate, dueDayOf } from '@/features/recurring/lib/recurring'

import type { SplitLeg } from '@/features/logging/components/AddExpenseCategory'
import type { Transaction } from '@/types'

/** Someone who owes you part of a purchase (features/logging/components/PeopleSplit). */
export interface PersonShare {
  name: string
  amount: number
  /** The leg their share is against; none for the whole purchase. */
  category?: string | null
}

/** An entry's tags, and whether they keep it out of the limits (db/tags.ts fieldsFor). */
export type TagFields = Pick<Transaction, 'tags' | 'outsideLimits'>

/** Where a share settles: the leg written for a category, and that category. */
type LegByCategory = Record<string, { txId: string | null; category: string }>

/** Whether an expense of this amount on this account is already logged on that day. */
export async function hasSameDayDup(date: string, amount: number, accountName: string) {
  const [y, m, d] = date.split('-').map(Number)
  const dayStart = new Date(y, m - 1, d, 0, 0, 0, 0)
  const dayEnd = new Date(y, m - 1, d, 23, 59, 59, 999)
  const sameDayTxs = await db.transactions
    .where('date')
    .between(dayStart.toISOString(), dayEnd.toISOString(), true, true)
    .toArray()
  return sameDayTxs.some(tx => tx.type === 'expense' && tx.amount === amount && tx.account === accountName)
}

/** The rows a new expense writes: one, or one per month of a plan. */
export function buildExpenseRows({
  amount,
  note,
  categoryName,
  accountName,
  date,
  count,
  now,
  updISO,
  tagged = {},
}: {
  amount: number
  note: string
  categoryName: string
  accountName: string
  date: string
  count: number
  now: Date
  updISO: string
  tagged?: TagFields
}) {
  // One charge per month, each dated a month after the last. Future dating
  // is the point: getCreditStatus treats everything past the cutoff as
  // outstanding, so the whole plan reduces available credit immediately
  // while only the current month's charge lands on this statement.
  // Shared across the plan's rows so deleting one can remove them all
  // without relying on the "(n/N)" label. Plain property, no index needed.
  const installmentId = count > 1 ? crypto.randomUUID() : null

  const rows: Array<Transaction & { txId: string }> = []
  let dueOn = date
  /* Every month steps from the day the plan was bought on, not from the
     date before it: a plan bought on the 31st is due Feb 28 and then
     Mar 31, where stepping on from Feb 28 left the rest on the 28th. */
  const firstDay = dueDayOf(date)
  for (let i = 0; i < count; i++) {
    const [y, m, d] = dueOn.split('-').map(Number)
    const txDate = new Date(y, m - 1, d, now.getHours(), now.getMinutes(), now.getSeconds())
    rows.push({
      txId: crypto.randomUUID(),
      type: 'expense',
      amount,
      description: count > 1 ? `${note || categoryName} (${i + 1}/${count})` : note,
      category: categoryName,
      account: accountName,
      date: txDate.toISOString(),
      synced: UNSYNCED,
      updatedAt: updISO,
      ...(installmentId ? { installmentId } : {}),
      ...tagged,
    })
    dueOn = advanceNextDate(dueOn, 'monthly', firstDay)
  }
  return rows
}

/**
 * One receivable per person, each pointing at the leg its share is for.
 *
 * `byCategory` maps a category name to the leg written for it. A person
 * pinned to Groceries settles against the Groceries row, so repaying
 * refunds Groceries - not whichever leg happened to be written first,
 * which is what every share used to do regardless of what it was for.
 * Unpinned falls back to that first leg, which is both the old
 * behaviour and the right one when there is only one leg to point at.
 *
 * @param shares  who owes what
 * @param note  the purchase's description
 * @param updISO  when it was saved
 * @param txId  the fallback leg
 * @param categoryName  the fallback category
 * @param byCategory  the leg written for each category
 */
export async function openReceivables(
  shares: PersonShare[],
  note: string,
  updISO: string,
  txId: string | null,
  categoryName: string,
  byCategory: LegByCategory = {},
) {
  for (const p of shares) {
    const pinned = p.category ? byCategory[p.category] : null
    await db.debts.add({
      name: p.name,
      contact: p.name,
      amount: p.amount,
      amountPaid: 0,
      type: 'owed_to_me',
      dueDate: null,
      notes: note || pinned?.category || categoryName,
      createdAt: updISO,
      sourceTxId: pinned?.txId ?? txId,
      sourceCategory: pinned?.category ?? categoryName,
      synced: UNSYNCED,
      updatedAt: updISO,
    })
  }
}

/**
 * Writes a purchase divided across categories, and what people owe on it.
 * Returns the first leg's txId, which a bought wish points at.
 */
export async function postSplitWithReceivables({
  accountName,
  date,
  note,
  splitLegs,
  shares,
  updISO,
  tagged = {},
}: {
  accountName: string
  date: string
  note: string
  splitLegs: SplitLeg[]
  shares: PersonShare[]
  updISO: string
  tagged?: TagFields
}) {
  const { ids } = await postSplitExpense({
    account: accountName,
    date,
    description: note || undefined,
    legs: splitLegs,
    allowOverdraw: true,
    tagged,
  })
  const legRows = await Promise.all(ids.map(id => db.transactions.get(id)))
  const byCategory: LegByCategory = {}
  legRows.forEach((row, i) => {
    const name = splitLegs[i]?.category
    if (name && !byCategory[name]) {
      byCategory[name] = { txId: row?.txId ?? null, category: name }
    }
  })
  await openReceivables(shares, note, updISO, legRows[0]?.txId ?? null, splitLegs[0].category, byCategory)
  return legRows[0]?.txId ?? null
}

/** Writes an expense's rows and moves the account's balance once for all of them. */
export async function postExpenseRows(rows: Transaction[], amount: number, count: number, accountName: string) {
  await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
    await db.transactions.bulkAdd(rows)
    // One adjustment for the whole plan -- same net effect as applying each
    // row, without re-reading the account once per month.
    await applyBalanceEffect({
      type: 'expense',
      amount: Math.round(amount * count * 100) / 100,
      account: accountName,
    })
  })
}
