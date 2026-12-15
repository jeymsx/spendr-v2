import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'

import { advanceNextDate, isTransferRecurring, parseDateLocal } from './recurring'

import type { Recurring } from '@/types'

/**
 * Recurring transfers: money you move between your own accounts on a
 * schedule, like 10,000 from the payroll account to BPI savings every payday.
 *
 * They are rows in the recurring table (type 'transfer', `account` the one it
 * leaves, `toAccount` the one it goes to) so they share the schedule, the
 * dates and the sync with bills and pay. What is theirs is here: which are
 * due, and how a day's worth of them is worded. The bell and push reminders
 * both read it, so the two always say the same thing.
 *
 * Several can fall on one day, and they are reminded as one message: a
 * payday that moves money to savings and to GCash is one thing to do, not
 * two notifications a minute apart.
 */

/** Where the check sheet opens: the Recurring page, with the due transfers up. */
export const MOVE_URL = '/recurring?move=1'

/** Active transfers, by next date then name. */
export function activeTransfers(recurring: Recurring[] | null | undefined): Recurring[] {
  return (recurring ?? [])
    .filter(r => r && isTransferRecurring(r) && r.active !== false && !!r.nextDate)
    .sort((a, b) => a.nextDate.localeCompare(b.nextDate) || (a.name ?? '').localeCompare(b.name ?? ''))
}

/**
 * The transfers whose day has come and not been moved or skipped yet: on or
 * before today. A late one stays due until it is dealt with, the way a bill
 * stays overdue, since the money it was meant to move has not moved.
 *
 * @param today  YYYY-MM-DD, local
 */
export function dueTransfers(recurring: Recurring[] | null | undefined, today: string): Recurring[] {
  return activeTransfers(recurring).filter(r => r.nextDate.slice(0, 10) <= today)
}

/** "₱10,000 to BPI savings": one transfer, as a line. */
export function transferLine(r: Pick<Recurring, 'amount' | 'account' | 'toAccount'>): string {
  const amount = r.amount > 0 ? fmt(r.amount, currencyOfAccountName(r.account)) : null
  return [amount, r.toAccount ? `to ${r.toAccount}` : null].filter(Boolean).join(' ')
}

/**
 * What a day's transfers say, as a notification.
 *
 * One: "Move money to BPI savings" over "₱10,000 from Payroll". Several:
 * "2 transfers to make" over each of them in a line.
 */
export function transferMessage(items: Array<Pick<Recurring, 'amount' | 'account' | 'toAccount'>>): {
  title: string
  body: string
} {
  if (items.length === 1) {
    const [r] = items
    const amount = r.amount > 0 ? fmt(r.amount, currencyOfAccountName(r.account)) : null
    return {
      title: r.toAccount ? `Move money to ${r.toAccount}` : 'Money to move',
      body: [amount, r.account ? `from ${r.account}` : null].filter(Boolean).join(' '),
    }
  }
  return { title: `${items.length} transfers to make`, body: items.map(transferLine).join(', ') }
}

/**
 * Every day a transfer falls on, up to `until`, with the transfers on it:
 * what push reminders are scheduled from.
 *
 * @param from   YYYY-MM-DD, the first day to include
 * @param until  YYYY-MM-DD, the last
 */
export function transferDays(
  recurring: Recurring[] | null | undefined,
  from: string,
  until: string,
): Array<{ date: string; items: Recurring[] }> {
  const byDate = new Map<string, Recurring[]>()
  for (const r of activeTransfers(recurring)) {
    let date = r.nextDate.slice(0, 10)
    // Bounded: a daily transfer across the horizon is the most there can be.
    for (let i = 0; i < 400 && date <= until; i++) {
      if (date >= from) byDate.set(date, [...(byDate.get(date) ?? []), r])
      // From the item's own day, so a 31st keeps its day after a short month.
      const next = advanceNextDate(date, r.frequency, r.dueDay, r.semiDays)
      if (!next || next <= date || !parseDateLocal(next)) break
      date = next
    }
  }
  return [...byDate.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([date, items]) => ({ date, items }))
}
