import { cleanTags } from '@/shared/lib/tagWords'

import { isSettled } from './entry'

import type { ToLog } from './entry'
import type { SentEntry } from '@/features/logging/lib/smart/types'

/**
 * What smart logging read, put with what the phone had already read.
 *
 * The phone's own reading stays wherever it was sure: an account it matched, a
 * category this person files it under. The answer only fills what was empty -
 * or, when the phone could not tell how many things a line holds, says that.
 *
 * @param mine  this line's entries, as the phone read them
 * @param sent  the checked answer for the same line (smart/checkEntries.ts)
 */
export function mergeLine(mine: ToLog[], sent: SentEntry[]): ToLog[] {
  if (!mine.length || !sent.length) return mine
  // Not bought at all: left out, and still there to be put back.
  if (sent.every(s => s.unsure === 'not an expense')) return mine.map(e => ({ ...e, skip: true }))

  const real = sent.filter(s => s.unsure !== 'not an expense')
  const sameThings =
    real.length === mine.length &&
    (mine.length === 1 || mine.every(e => real.filter(s => s.amount === e.amount).length === 1))
  if (sameThings) {
    return mine.map(e => fill(e, mine.length === 1 ? real[0] : real.find(s => s.amount === e.amount)!))
  }
  // It sees a different number of things in the line. Believed only where the phone was not sure itself.
  if (mine.every(isSettled) || real.some(s => !s.amount)) return mine
  const first = mine[0]
  const tags = cleanTags(mine.flatMap(e => e.tags ?? []))
  return real.map((s, i) =>
    fill(
      {
        key: `${first.line}.${i}`,
        line: first.line,
        said: first.said,
        type: s.type === 'income' ? 'inflow' : s.type,
        what: s.what,
        amount: s.amount,
        category: null,
        account: s.account ?? first.account,
        toAccount: s.to,
        day: first.day,
        fee: null,
        ...(tags.length && s.type !== 'transfer' ? { tags } : {}),
      },
      s,
    ),
  )
}

function fill(e: ToLog, s: SentEntry): ToLog {
  const type = s.type === 'income' ? 'inflow' : s.type
  // A payment to somebody and money moved are easily taken for each other: the phone's word on it stands.
  if (type !== e.type && isSettled(e)) return e
  const amount = e.amount ?? (s.unsure === 'two amounts' ? null : s.amount)
  const out: ToLog = {
    ...e,
    type,
    amount,
    what: type === 'transfer' ? '' : e.what || s.what,
    category: type === 'transfer' ? null : type === e.type ? (e.category ?? s.category) : s.category,
    account: e.account ?? s.account,
    toAccount: type === 'transfer' ? (e.toAccount ?? s.to) : null,
    day: e.day ?? s.date,
  }
  if (amount) delete out.amounts
  if (out.account) delete out.unknownAccount
  return out
}
