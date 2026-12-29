import { statementDueDate } from '@/features/accounts/lib/creditBills'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { loanStatus } from '@/features/accounts/lib/loans'
import { addMonths, monthKeyOf, parseMonth, wrappedMessage } from '@/features/recap/lib/recap'
import { advanceNextDate, isBillRecurring, parseDateLocal } from '@/features/recurring/lib/recurring'
import { MOVE_URL, transferDays, transferMessage } from '@/features/recurring/lib/transfers'
import { isFlowRow } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { readyAt, wishBody } from '@/features/wishlist/lib/wishes'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { toDateInput, txMonthKey } from '@/shared/lib/txDate'

import { nudgeReminders } from './nudge'
import { tripReminders } from './tripReminders'

import type { Account, Recurring, Transaction, TripRow, WishRow } from '@/types'

/**
 * The reminders a ledger is owed, worked out on the device.
 *
 * ── Why the phone decides and the server only delivers ──
 *
 * A reminder that fires while the app is closed has to be sent by a server -
 * an iPhone will not let a web app schedule a notification of its own. The
 * obvious design has that server read the ledger and decide what is due. It
 * would mean a second copy of the card-cycle rules, in another language, on
 * another machine, drifting from this one - the due-date bug that was just
 * fixed would have had two places to be fixed in.
 *
 * So the rules stay here. The device turns the ledger into a short list -
 * when, and what to say - and uploads only that. The server's whole job is
 * "send the ones whose time has come", and it never reads a transaction.
 *
 * ── What is reminded ──
 *
 *   A card payment, three days before its due date and on the day, while the
 *   statement still has something owing. Both the statement that has closed
 *   and the one now running, so a phone that is not opened for a month still
 *   hears about next month's.
 *
 *   A bill, on the day it is due, for every occurrence inside the horizon.
 *   Income that arrives on a schedule is not reminded - there is nothing to do.
 *
 *   A loan's payment, three days before and on the day, until it is paid.
 *
 *   The month's recap, on the 1st - once there is anything in the month to
 *   look back on.
 *
 *   The daily check-in, if it is on: at the time chosen, on each day nothing
 *   has been logged by then (features/notifications/lib/nudge.ts).
 *
 *   What is left of a trip, at 9 on each of its nights (./tripReminders.ts).
 *
 * The rest at 9 in the morning, local time - stored as an
 * absolute instant, so the server needs no idea what time zone anybody is in.
 *
 * ── Tags ──
 *
 * Each reminder has a tag that names it for good: the card or bill, the due
 * date, and which of the reminders for it this is. Re-uploading the same list
 * changes nothing; a card paid off drops its tags and the server forgets them.
 * The tag is also the notification's own tag, so a reminder delivered twice
 * replaces itself instead of stacking.
 */

/** The hour a reminder goes off, local time. */
export const REMINDER_HOUR = 9
/** How far ahead to schedule. Longer than a month, so every monthly bill and
 *  the next card statement are always in it. */
export const HORIZON_DAYS = 40
/** A ledger with a daily bill would otherwise schedule forty of them. */
export const MAX_REMINDERS = 60
/** Days before a card's due date for the early warning. */
export const CARD_LEAD_DAYS = 3

const DAY_MS = 864e5

function at9(d: Date, days = 0) {
  return new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, REMINDER_HOUR, 0, 0, 0)
}

function ymd(d: Date) {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

/**
 * A short id that is safe in a URL and a PostgREST filter: the stable sync id
 * when the record has one, else a hash of its name. Names are free text -
 * commas, quotes, brackets - and a tag goes into an `in (...)` list.
 */
export function stableKey(rec: { syncId?: string | null; name?: string; id?: number }) {
  if (rec?.syncId && /^[0-9a-z-]+$/i.test(rec.syncId)) return rec.syncId.toLowerCase()
  let h = 0x811c9dc5
  for (const ch of String(rec?.name ?? rec?.id ?? '')) {
    h ^= ch.codePointAt(0) ?? 0
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `n${h.toString(16)}`
}

/** Where a card's reminder or notification opens. */
export const cardUrl = (acct: Pick<Account, 'name'>) => `/accounts?open=${encodeURIComponent(acct.name)}`

/**
 * The statements a card still has to be paid for, and when.
 *
 * The closed statement, with the figure it still wants - and the one running
 * now, as it stands. The running one's amount is not known until it closes,
 * so it is null; by then the app has usually been opened and the figure is
 * the real one.
 *
 * Shared by push reminders and the in-app notifications, so the two can
 * never disagree about when a card is due.
 *
 * @param acct   a credit account with a due day
 */
export function cardStatements(
  acct: Account,
  transactions: Transaction[],
  now: Date,
): Array<{ due: Date; amount: number | null }> {
  const s = getCreditStatus(acct, transactions, now)
  const out: Array<{ due: Date; amount: number | null }> = []
  if (s.stmtOutstanding > 0) {
    const due = statementDueDate(s.cycleEnd, acct.dueDate ?? undefined)
    if (due) out.push({ due, amount: s.stmtOutstanding })
  }
  /* `carried` is signed on purpose: paying ahead of the cutoff leaves it
     negative, and that credit comes off the next statement - so a card paid
     in full before the statement closes has nothing to remind about. */
  if (s.carried + s.nextStatementTotal - s.heldNext > 0.005) {
    const due = statementDueDate(s.nextCycleEnd, acct.dueDate ?? undefined)
    if (due) out.push({ due, amount: null })
  }
  return out
}

export interface Reminder {
  tag: string
  /** ISO instant */
  fireAt: string
  title: string
  body: string
  /** where tapping it opens the app */
  url: string
}

/** Soonest first, and a fixed order within the same minute. */
const byTime = (a: Reminder, b: Reminder) => a.fireAt.localeCompare(b.fireAt) || a.tag.localeCompare(b.tag)

/**
 * @param input  `nudge`: the daily check-in's time, 'HH:MM', or off.
 *   `wishes`: the wishlist: each waiting one is asked about when its wait ends
 */
export function buildReminders({
  accounts = [],
  transactions = [],
  recurring = [],
  nudge = null,
  wishes = [],
  trips = [],
  now = new Date(),
}: {
  accounts?: Account[]
  transactions?: Transaction[]
  recurring?: Recurring[]
  nudge?: unknown
  wishes?: WishRow[]
  trips?: TripRow[]
  now?: Date
} = {}): Reminder[] {
  const until = now.getTime() + HORIZON_DAYS * DAY_MS
  const out: Reminder[] = []
  const push = (r: Reminder) => {
    const t = new Date(r.fireAt).getTime()
    if (t > now.getTime() && t <= until) out.push(r)
  }

  for (const acct of accounts) {
    if (acct?.type !== 'credit' || !acct.dueDate) continue
    const key = stableKey(acct)
    const url = cardUrl(acct)

    /* Short on purpose. A lock screen shows two lines, and the phone already
       labels it Spendr - so the title is the card and when, and the line
       under it is the one figure that matters. */
    for (const { due, amount } of cardStatements(acct, transactions, now)) {
      const body =
        amount != null
          ? `${fmt(amount, acct.currency || currencyOfAccountName(acct.name))} to pay`
          : 'Check your statement for the amount'
      push({
        tag: `card:${key}:${ymd(due)}:early`,
        fireAt: at9(due, -CARD_LEAD_DAYS).toISOString(),
        title: `${acct.name} due in ${CARD_LEAD_DAYS} days`,
        body,
        url,
      })
      push({
        tag: `card:${key}:${ymd(due)}:due`,
        fireAt: at9(due).toISOString(),
        title: `${acct.name} due today`,
        body,
        url,
      })
    }
  }

  /* A loan's payment, three days before and on the day - the same two a card
     gets, worded the same way, until this month's is paid. */
  for (const acct of accounts) {
    if (acct?.type !== 'loan' || !acct.dueDate || !((acct.minimumPayment ?? 0) > 0)) continue
    const s = loanStatus(acct, transactions, now)
    if (!s.nextDue || !(s.owed > 0.005) || !s.next) continue
    const key = stableKey(acct)
    const body = `${fmt(s.next.amount, acct.currency || currencyOfAccountName(acct.name))} to pay`
    const url = acct.id != null ? `/accounts/${acct.id}` : '/accounts'
    push({
      tag: `loan:${key}:${ymd(s.nextDue)}:early`,
      fireAt: at9(s.nextDue, -CARD_LEAD_DAYS).toISOString(),
      title: `${acct.name} due in ${CARD_LEAD_DAYS} days`,
      body,
      url,
    })
    push({
      tag: `loan:${key}:${ymd(s.nextDue)}:due`,
      fireAt: at9(s.nextDue).toISOString(),
      title: `${acct.name} due today`,
      body,
      url,
    })
  }

  for (const bill of recurring) {
    // Bills only - pay has nothing to remind, and transfers are reminded below.
    if (!bill || bill.active === false || !bill.nextDate || !isBillRecurring(bill)) continue
    const key = stableKey(bill)
    const cur = currencyOfAccountName(bill.account)
    const body = [bill.amount > 0 ? fmt(bill.amount, cur) : null, bill.account ? `from ${bill.account}` : null]
      .filter(Boolean)
      .join(' ')

    let date = String(bill.nextDate).slice(0, 10)
    // Bounded: a daily bill across the horizon is the most there can be.
    for (let i = 0; i < HORIZON_DAYS + 1; i++) {
      const d = parseDateLocal(date)
      if (!d || d.getTime() > until) break
      push({
        tag: `bill:${key}:${date}`,
        fireAt: at9(d).toISOString(),
        title: `${bill.name} due today`,
        body,
        url: '/recurring',
      })
      // From the bill's due day, so a 31st keeps its day after a short month.
      const next = advanceNextDate(date, bill.frequency, bill.dueDay, bill.semiDays)
      if (!next || next <= date) break
      date = next
    }
  }

  /* Transfers, at 9 on each day one falls on, every one that day in one
     message. The tag names the transfers in it, so a day that gains or
     loses one is a new reminder and the old one is withdrawn. */
  for (const { date, items } of transferDays(recurring, ymd(now), ymd(new Date(until)))) {
    const d = parseDateLocal(date)
    if (!d) continue
    push({
      tag: `move:${date}:${items.map(r => stableKey(r)).join('+')}`,
      fireAt: at9(d).toISOString(),
      ...transferMessage(items),
      url: MOVE_URL,
    })
  }

  /* This month's recap, due on the 1st of the next - and last month's too,
     until 9 on the 1st has passed. Without it, opening the app at 7 on the
     1st rebuilt a list that no longer had the recap about to go out, and the
     upload's clean-up withdrew it from the server two hours before it fired.
     push() drops it once its time is past. */
  const nowIso = now.toISOString()
  const recaps: Reminder[] = []
  for (const month of [addMonths(monthKeyOf(now), -1), monthKeyOf(now)]) {
    const logged = spendingRows(transactions).some(
      t => isFlowRow(t) && (t.date ?? '') <= nowIso && txMonthKey(t.date) === month,
    )
    if (!logged) continue
    const { year, month: m } = parseMonth(month)
    const fireAt = new Date(year, m + 1, 1, REMINDER_HOUR)
    if (fireAt.getTime() <= now.getTime() || fireAt.getTime() > until) continue
    recaps.push({
      tag: `recap:${month}`,
      fireAt: fireAt.toISOString(),
      // Worded as the bell words it (features/notifications/lib/notifications.ts): the two are one message.
      ...wrappedMessage(month),
    })
  }

  /* A wish, the morning its wait ends (features/wishlist/lib/wishes.ts): the same words the
     bell has for it. Decided early, it is not in the list, and the upload
     withdraws it. */
  for (const w of wishes) {
    if (!w || (w.status ?? 'waiting') !== 'waiting' || !w.coolUntil) continue
    // wishes.ts asks for both dates, and reads each with ?. so either may be missing.
    const at = readyAt(w as Parameters<typeof readyAt>[0])
    push({
      tag: `wish:${w.syncId ?? w.id}:${w.coolUntil}`,
      fireAt: at.toISOString(),
      title: `Still want ${w.name}?`,
      body: wishBody(w, at),
      url: '/wishlist',
    })
  }

  /* The daily check-in, when it is on (features/notifications/lib/nudge.ts): two weeks of them,
     today's left out once today has something logged, and a trip's own days
     left to what the trip has to say (tripReminders.ts). */
  const nights = tripReminders({ trips, transactions, now, until })
  const taken = new Set(nights.map(r => toDateInput(new Date(r.fireAt))))
  const nudges = nudgeReminders({ nudge, transactions, now }).filter(r => !taken.has(toDateInput(new Date(r.fireAt))))

  /* The cap is for a ledger of daily bills. It must not cost the one
     reminder a month that is not a bill, so the recaps are kept outside it -
     and the check-ins, which were asked for by name and must neither be
     crowded out by bills nor crowd a bill out. */
  return [...out.sort(byTime).slice(0, MAX_REMINDERS - recaps.length), ...recaps, ...nights, ...nudges].sort(byTime)
}

/**
 * A fingerprint of a reminder list, so an unchanged one is not uploaded
 * again. Order-independent because buildReminders sorts.
 */
export function reminderDigest(list: Reminder[]) {
  let h = 0x811c9dc5
  for (const ch of JSON.stringify(list)) {
    h ^= ch.charCodeAt(0)
    h = Math.imul(h, 0x01000193) >>> 0
  }
  return `${list.length}:${h.toString(16)}`
}
