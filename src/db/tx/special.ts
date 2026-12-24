/** Templates, refunds and split expenses. Part of db/txHelpers.ts. */

import { applyBalanceEffect } from '@/db/balances'
import db, { UNSYNCED } from '@/db/db'

import { OverdrawError, checkOverdraw } from './overdraw'

import type { Template, Transaction } from '@/types'

/**
 * Write a quick-transaction template, replacing one of the same name and type.
 *
 * It upserts rather than adds because the name is no longer typed - it is
 * derived from the record being saved (its note, or the two accounts, or the
 * category), so saving the same transfer twice used to mean two identical
 * "Metrobank → Maya" rows in the picker with nothing to tell them apart.
 * Replacing keeps the newest amount, which is the one you just confirmed.
 *
 * `name` is a plain index, not a unique one, so this is a lookup and a
 * decision rather than a caught constraint error.
 */
export async function saveTemplate(row: Template) {
  if (!row?.name) return null
  const existing = await db.templates
    .where('name')
    .equals(row.name)
    .filter(t => t.type === row.type)
    .first()

  /* updatedAt, not just createdAt. The pull takes a remote row only when it
     is strictly newer, so a template saved without one read as infinitely old
     and was overwritten on the next sync by whatever remote row shared its
     local_id - you saved an expense as a template, it appeared, and a reload
     replaced it with a stranger.

     The creating hook in db/db.ts stamps this too, and belt-and-braces is the
     right call for the one function that shipped the bug: it makes this
     correct on its own rather than correct because of something two files
     away. */
  const nowISO = new Date().toISOString()
  const payload = { ...row, createdAt: nowISO, updatedAt: nowISO, synced: UNSYNCED }
  if (existing) {
    await db.templates.update(existing.id!, payload)
    return existing.id
  }
  return db.templates.add(payload)
}

/**
 * Money coming back on a purchase.
 *
 * ── Not a delete, and not an edit ──
 *
 * A refund is two events at two times. The money genuinely left on the 2nd
 * and genuinely came back on the 20th, and both of those are true of your
 * balance on every day in between. Deleting the original erases the seven
 * weeks you were actually out of pocket; editing its amount down rewrites a
 * statement your bank has already billed you for, which is the one thing
 * getCreditStatus cannot survive - a charge has to stay in the cycle it
 * happened in.
 *
 * Editing is for "I typed 240 instead of 2,400", where the event was always
 * 2,400. This is for "it came back".
 *
 * ── The shape ──
 *
 * An ordinary expense with a NEGATIVE amount, carrying `refundOf`. See
 * features/transactions/lib/txMoney.ts for why that beats a fourth transaction type: every existing
 * sum-by-category is already right about it, because they all add.
 *
 * It inherits the original's category on purpose - a refund that landed
 * somewhere else would leave the category it came from overstated forever.
 * The ACCOUNT can differ, because a card refund sometimes arrives as cash or
 * as store credit against a different card.
 *
 * @returns the new row's id, for an undo
 */
export async function postRefund({
  originalTxId,
  amount,
  toAccount,
  description,
  date,
}: {
  originalTxId: string
  amount: number
  toAccount?: string
  description?: string
  date?: string
}): Promise<number | null> {
  if (!originalTxId) throw new Error('A refund needs the purchase it came from.')
  if (!(amount > 0)) throw new Error('A refund needs an amount.')

  const original = await db.transactions.where('txId').equals(originalTxId).first()
  if (!original) throw new Error('That purchase is no longer here.')
  if (original.type !== 'expense') throw new Error('Only a purchase can be refunded.')

  const account = toAccount || original.account
  if (!account) throw new Error('A refund needs an account to land in.')

  const nowISO = date ?? new Date().toISOString()
  let addedId: number | null = null

  await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
    addedId = await db.transactions.add({
      txId: crypto.randomUUID(),
      type: 'expense',
      // Negative: this is the whole mechanism. See features/transactions/lib/txMoney.ts.
      amount: -Math.abs(amount),
      description: description || `Refund · ${original.description || original.category || 'purchase'}`,
      category: original.category,
      account,
      date: nowISO,
      refundOf: originalTxId,
      // And its tags: money back on the hotel is the trip's money back.
      ...(original.tags?.length ? { tags: original.tags, outsideLimits: original.outsideLimits ?? null } : {}),
      synced: UNSYNCED,
      updatedAt: nowISO,
    })
    /* An expense applies `-a`, and `a` is negative here, so the balance goes
       UP by the refund. No special case, which is the point. */
    await applyBalanceEffect({ type: 'expense', amount: -Math.abs(amount), account })
  })

  return addedId
}

/**
 * One purchase, filed under more than one category.
 *
 * Written as N ordinary expenses sharing a `splitId` rather than one row with
 * an array on it. Every sum-by-category in the app is then already correct
 * about a split without knowing splits exist, because each leg is simply an
 * expense - the same reason installments are N rows sharing an installmentId.
 *
 * The id exists so the UI can present them as one purchase and delete them as
 * a unit. Nothing derives a total from it.
 *
 * The legs share a date and a description so they read as one thing in the
 * ledger, and the balance moves once for the total rather than once per leg.
 */
export async function postSplitExpense({
  account,
  date,
  description,
  legs,
  allowOverdraw = false,
  tagged = {},
}: {
  account: string
  date?: string
  description?: string
  legs: Array<{ category: string; amount: number }>
  allowOverdraw?: boolean
  /** On every leg: the purchase is what was tagged, not a part of it. */
  tagged?: Partial<Pick<Transaction, 'tags' | 'outsideLimits'>>
}): Promise<{ splitId: string; ids: number[] }> {
  if (!account) throw new Error('A purchase needs an account.')
  const clean = (legs ?? []).filter(l => l?.category && l.amount > 0)
  if (clean.length < 2) throw new Error('A split needs at least two categories.')

  const total = Math.round(clean.reduce((s, l) => s + l.amount, 0) * 100) / 100
  if (!(total > 0)) throw new Error('A purchase needs an amount.')

  if (!allowOverdraw) {
    const over = await checkOverdraw(account, total)
    if (over) throw new OverdrawError(over.name, over.balance ?? 0, total)
  }

  const nowISO = date ?? new Date().toISOString()
  const splitId = crypto.randomUUID()
  const ids: number[] = []

  await db.transaction('rw', [db.transactions, db.accounts, db.balances], async () => {
    for (const leg of clean) {
      const id = await db.transactions.add({
        txId: crypto.randomUUID(),
        type: 'expense',
        amount: Math.round(leg.amount * 100) / 100,
        description: description || leg.category,
        category: leg.category,
        account,
        date: nowISO,
        splitId,
        ...tagged,
        synced: UNSYNCED,
        updatedAt: nowISO,
      })
      ids.push(id)
    }
    /* One adjustment for the whole purchase. Same net effect as applying each
       leg, without re-reading the account once per category. */
    await applyBalanceEffect({ type: 'expense', amount: total, account })
  })

  return { splitId, ids }
}
