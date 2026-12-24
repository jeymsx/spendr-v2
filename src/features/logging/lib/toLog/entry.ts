import { LOCKED_INFLOW } from '@/features/categories/lib/phCategories'

import type { Category } from '@/types'

/**
 * One thing waiting to be logged, read from a line of a note or from something
 * said. Nothing here is saved: a list of these is shown (components/ToLogSheet)
 * and a person says yes to it (toLog/save.ts).
 */
export interface ToLog {
  key: string
  /** The line of the note it came from; for something said, which of the things it was. */
  line: number
  /** The words it came from, as they were written or said. */
  said: string
  type: 'expense' | 'inflow' | 'transfer'
  /** What it was, or '' when the words say nothing more than the amount. */
  what: string
  amount: number | null
  category: string | null
  /** Paid from, received in, or, for a transfer, where it leaves. */
  account: string | null
  /** For a transfer, where it goes. */
  toAccount: string | null
  /** YYYY-MM-DD when the words give a day. */
  day: string | null
  fee: number | null
  /** Named, shortened or misspelled: "bpi cred" for BPI Credit, for saying what was read. */
  accountSaid?: string
  /** Named, and not one of yours. */
  unknownAccount?: string
  /** Every number that could be the amount, when it could be more than one. */
  amounts?: number[]
  /** Written with a #. In a list, with the trip its day falls in as well (list.ts). */
  tags?: string[]
  /** Left out of this time, by the person. */
  skip?: boolean
}

/** What it still needs before it can be saved, the first of them, or null. */
export type Missing = 'amount' | 'account' | 'toAccount'

export function missing(e: ToLog): Missing | null {
  if (!e.amount) return 'amount'
  if (!e.account) return 'account'
  if (e.type === 'transfer' && (!e.toAccount || e.toAccount === e.account)) return 'toAccount'
  return null
}

/**
 * Whether the phone read all of it by itself. What it could not is worth
 * asking smart reading about; an amount that is simply not there is not, and
 * neither is an account nobody named.
 */
export function isSettled(e: ToLog): boolean {
  if (e.amounts || e.unknownAccount) return false
  return e.type === 'transfer' || !!e.category
}

/**
 * The category it is filed under: its own, or the catch-all, which every list
 * has: Others, and for money in, Income. Of its own kind, since money in and
 * money out can each have an Others.
 */
export function categoryFor<C extends Partial<Category>>(e: ToLog, categories: C[]): C | undefined {
  const type = e.type === 'inflow' ? 'inflow' : 'expense'
  const of = categories.filter(c => (c.type ?? 'expense') === type)
  return (
    of.find(c => c.name === e.category) ??
    (type === 'inflow' ? of.find(c => c.name === LOCKED_INFLOW.name) : undefined) ??
    of.find(c => c.name === 'Others') ??
    of.find(c => c.name && c.name !== 'Transfer Fee')
  )
}

export const categoryOf = (e: ToLog, categories: Array<Partial<Category>>): string =>
  categoryFor(e, categories)?.name ?? 'Others'

/** Its name in the list. */
export const titleOf = (e: ToLog, categories: Array<Partial<Category>>): string =>
  e.what || (e.type === 'transfer' ? 'Transfer' : categoryOf(e, categories))
