import { dayName, dueWords, overdueBy } from '@/shared/lib/dayWords'
import { currencyOfAccountName, txBase } from '@/shared/lib/money/fxContext'
import { monthOf, monthWord } from '@/shared/lib/months'
import { isoToDateInput, toDateInput } from '@/shared/lib/txDate'

import { advanceNextDate, daysUntil, isIncomeRecurring, isTransferRecurring, parseDateLocal } from './recurring'

import type { EnrichedRecurring, LoanDue } from './recurringList'
import type { CardBill } from '@/features/accounts/lib/creditBills'
import type { Account, Transaction } from '@/types'

/**
 * What falls on each day of a month: the bills, the pay and the transfers on
 * Recurring, and the card statements and loan payments that are owed beside
 * them. What the Recurring calendar draws, and the figure over it.
 *
 * ── A tick is a payment, not a guess ──
 *
 * A day behind the bill's next date is not proof it was paid: a bill added in
 * December has no November. So the past comes from the charges themselves,
 * which carry the due date they paid (db/bills.ts), and a day with no charge
 * shows nothing at all.
 */

export type MarkKind = 'bill' | 'card' | 'loan' | 'income' | 'transfer'
export type MarkState = 'paid' | 'late' | 'due'

export interface DayMark {
  key: string
  /** YYYY-MM-DD, the day it is due. */
  date: string
  kind: MarkKind
  name: string
  /** In the account's own currency; `base` is the same in the ledger's. */
  amount: number
  currency: string | null
  base: number
  state: MarkState
  /** The Recurring row, for a bill, pay or a transfer. */
  rec?: EnrichedRecurring
  /** The account itself, for a card statement or a loan. */
  account?: Account
}

export interface BillMonthInput {
  recurring: EnrichedRecurring[]
  transactions: Transaction[]
  cardBills: CardBill[]
  loanDues: LoanDue[]
  /** YYYY-MM-DD, local. */
  today: string
}

/** What a day leads with when several things share it: what you owe comes first. */
const RANK: Record<MarkKind, number> = { card: 0, loan: 1, bill: 2, income: 3, transfer: 4 }

const kindOf = (r: EnrichedRecurring): MarkKind =>
  isIncomeRecurring(r) ? 'income' : isTransferRecurring(r) ? 'transfer' : 'bill'

const inBase = (amount: number, account?: string | null) =>
  txBase({ type: 'expense', amount, account: account ?? undefined })

// ── The marks ────────────────────────────────────────────────────────────────

/** Every charge a Recurring row has posted, on the day it was due. */
function paidMarks({ recurring, transactions }: BillMonthInput): DayMark[] {
  const byId = new Map(recurring.map(r => [r.id, r]))
  const bySync = new Map(recurring.filter(r => r.syncId).map(r => [r.syncId, r]))
  const out = new Map<string, DayMark>()
  for (const t of transactions) {
    /* The stable id when the charge has one. The local one is only for charges
       from before it: a bill deleted and made again can be handed the same
       local id as a different bill. */
    const rec = t.recurringSyncId ? bySync.get(t.recurringSyncId) : t.recurringId ? byId.get(t.recurringId) : undefined
    if (!rec) continue
    const date = t.recurringPrevDate?.slice(0, 10) || isoToDateInput(t.date)
    if (!date) continue
    const key = `rec-${rec.id}-${date}`
    const had = out.get(key)
    const account = t.account ?? t.fromAccount ?? rec.account
    out.set(key, {
      key,
      date,
      kind: kindOf(rec),
      name: rec.name,
      amount: (had?.amount ?? 0) + t.amount,
      currency: t.currency ?? currencyOfAccountName(account),
      base: (had?.base ?? 0) + txBase(t),
      state: 'paid',
      rec,
    })
  }
  return [...out.values()]
}

/** Every day an active row falls on from its next date to `until`. */
function comingMarks({ recurring, today }: BillMonthInput, until: string): DayMark[] {
  const out: DayMark[] = []
  for (const rec of recurring) {
    if (!rec.active || !parseDateLocal(rec.nextDate)) continue
    let date = rec.nextDate.slice(0, 10)
    // Bounded: a daily bill across the whole calendar is the most there can be.
    for (let i = 0; i < 800 && date <= until; i++) {
      out.push({
        key: `rec-${rec.id}-${date}`,
        date,
        kind: kindOf(rec),
        name: rec.name,
        amount: rec.amount ?? 0,
        currency: currencyOfAccountName(rec.account),
        base: inBase(rec.amount ?? 0, rec.account),
        state: date < today ? 'late' : 'due',
        rec,
      })
      const next = advanceNextDate(date, rec.frequency, rec.dueDay, rec.semiDays)
      if (!next || next <= date) break
      date = next
    }
  }
  return out
}

/** The statements and loan payments owed now. Only the next of each is known. */
function accountMarks({ cardBills, loanDues, today }: BillMonthInput): DayMark[] {
  const mark = (kind: 'card' | 'loan', account: Account, amount: number, due: Date): DayMark => {
    const date = toDateInput(due)
    return {
      key: `${kind}-${account.id}`,
      date,
      kind,
      name: account.name,
      amount,
      currency: account.currency ?? null,
      base: inBase(amount, account.name),
      state: date < today ? 'late' : 'due',
      account,
    }
  }
  return [
    ...cardBills.filter(b => b.dueDate).map(b => mark('card', b.account, b.amount, new Date(b.dueDate!))),
    ...loanDues.map(l => mark('loan', l.account, l.status.next?.amount ?? 0, l.status.nextDue!)),
  ]
}

/**
 * Everything the calendar can show, by day, up to the end of `lastMonth`.
 *
 * @param lastMonth  'YYYY-MM'
 */
export function marksByDay(input: BillMonthInput, lastMonth: string): Map<string, DayMark[]> {
  const until = `${lastMonth}-31`
  const paid = paidMarks(input)
  const done = new Set(paid.map(m => m.key))
  const all = [...paid, ...comingMarks(input, until).filter(m => !done.has(m.key)), ...accountMarks(input)]
  all.sort((a, b) => a.date.localeCompare(b.date) || RANK[a.kind] - RANK[b.kind] || a.name.localeCompare(b.name))
  const days = new Map<string, DayMark[]>()
  for (const m of all) days.set(m.date, [...(days.get(m.date) ?? []), m])
  return days
}

/** A month's marks, in order. */
export function marksIn(days: Map<string, DayMark[]>, ym: string): DayMark[] {
  return [...days.entries()].filter(([date]) => monthOf(date) === ym).flatMap(([, marks]) => marks)
}

/**
 * The figure over the calendar, and what it is.
 *
 * Bills only, as every bill total in the app is: a card statement holds bills
 * already counted here, and pay and transfers are not spent. This month is
 * what is still to pay, a late one from last month included, since that is
 * owed now; a month ahead is all of its bills; one gone by is what was paid.
 */
export function monthFigure(
  days: Map<string, DayMark[]>,
  ym: string,
  today: string,
): { label: string; amount: number; count: number } {
  const now = monthOf(today)
  const bills = [...days.values()].flat().filter(m => m.kind === 'bill')
  const of =
    ym === now
      ? bills.filter(m => m.state !== 'paid' && monthOf(m.date) <= ym)
      : ym > now
        ? bills.filter(m => m.state !== 'paid' && monthOf(m.date) === ym)
        : bills.filter(m => m.state === 'paid' && monthOf(m.date) === ym)
  const word = monthWord(ym)
  return {
    label: ym === now ? `Bills left in ${word}` : ym > now ? `Bills in ${word}` : `Bills paid in ${word}`,
    amount: of.reduce((s, m) => s + m.base, 0),
    count: of.length,
  }
}

// ── The words ────────────────────────────────────────────────────────────────

const DONE: Record<MarkKind, string> = {
  bill: 'Paid',
  card: 'Paid',
  loan: 'Paid',
  income: 'Received',
  transfer: 'Moved',
}

/**
 * When a mark is due, or that it is done, and how that should look.
 *
 * Late pay and a late transfer are waiting on you, not owed to anyone: amber
 * and "not marked yet", as their rows on Recurring say it.
 */
export function markWords(m: DayMark): { text: string; tone: 'done' | 'late' | 'waiting' | 'calm' } {
  const due = parseDateLocal(m.date)!
  if (m.state === 'paid') return { text: DONE[m.kind], tone: 'done' }
  if (m.state === 'late') {
    if (m.kind === 'income') return { text: 'Not marked yet', tone: 'waiting' }
    if (m.kind === 'transfer') return { text: 'Not moved yet', tone: 'waiting' }
    return { text: overdueBy(-daysUntil(m.date)!), tone: 'late' }
  }
  return { text: m.kind === 'card' || m.kind === 'loan' ? dueWords(due).text : dayName(due), tone: 'calm' }
}

/** Where the money leaves from, or goes: "BPI", "BPI to GCash". */
export function markWhere(m: DayMark): string {
  if (m.kind === 'card') return 'Card statement'
  if (m.kind === 'loan') return 'Loan payment'
  return m.kind === 'transfer' ? `${m.rec?.account} to ${m.rec?.toAccount ?? '?'}` : (m.rec?.account ?? '')
}
