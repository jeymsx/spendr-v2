import { norm } from '@/features/logging/lib/quickParse/text'
import { localDateStr } from '@/features/logging/lib/terms'

import type { ToLog } from './entry'
import type { Transaction } from '@/types'

/**
 * Whether something about to be logged is in the ledger already: the add
 * forms' own check (expenseSave.ts hasSameDayDup) - the same amount, account
 * and day - for a whole list, against the rows already in hand.
 *
 * Closer than the form's in one way. A form asks about one expense, and a
 * second question is one tap; a list of nine small cash amounts on one day
 * would be asked about half of them. So what they are called has to agree
 * too, when both are called something.
 */

interface Look {
  /** YYYY-MM-DD, for the ones that give no day. */
  day: string
  txs: Transaction[]
}

const words = (s: string | null | undefined) =>
  norm(s ?? '')
    .split(' ')
    .filter(w => w.length > 1)

function sameThing(e: ToLog, tx: Transaction): boolean {
  const a = words(e.what)
  const b = words(tx.description)
  if (!a.length || !b.length) return !e.category || !tx.category || e.category === tx.category
  return a.some(w => b.includes(w))
}

/**
 * The keys of the entries that look logged, each with the row it looks like.
 * One row answers for one entry: "jeep 13" twice, with one jeep logged, leaves one.
 */
export function alreadyLogged(entries: ToLog[], { day, txs }: Look): Map<string, Transaction> {
  const out = new Map<string, Transaction>()
  if (!entries.length) return out
  const days = new Set(entries.map(e => e.day ?? day))
  const pool = new Map<string, Transaction[]>()
  for (const tx of txs) {
    const on = tx.date ? localDateStr(new Date(tx.date)) : ''
    if (!days.has(on)) continue
    const key = `${on}|${tx.type}|${tx.amount}`
    const same = pool.get(key)
    if (same) same.push(tx)
    else pool.set(key, [tx])
  }
  for (const e of entries) {
    if (!e.amount) continue
    const rows = pool.get(`${e.day ?? day}|${e.type}|${e.amount}`) ?? []
    const i = rows.findIndex(tx =>
      e.type === 'transfer'
        ? tx.fromAccount === e.account && tx.toAccount === e.toAccount
        : (!e.account || tx.account === e.account) && sameThing(e, tx),
    )
    if (i >= 0) out.set(e.key, rows.splice(i, 1)[0])
  }
  return out
}
