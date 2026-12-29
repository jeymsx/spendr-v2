import { dueWords } from '@/shared/lib/dayWords'

import { getCreditStatus, getNextCycleRange, cutoffDayOf } from './creditCycle'

import type { Account, Transaction } from '@/types'

/** A card's statement, as the Bills page lists it beside real bills. */
export interface CardBill {
  /** What the Bills page branches on. */
  kind: 'card'
  id: string
  account: Account
  name: string
  /** What the closed statement still wants. */
  amount: number
  minimumDue: number
  /** Everything the card holds, including charges since the cutoff. */
  totalBalance: number
  dueDate: string | null
  daysUntil: number | null
  overdue: boolean
  cycleEnd: Date
}

/** What getCreditStatus returns, as far as these read it. */
interface StatusLike {
  stmtOutstanding?: number
  cycleEnd?: Date
  nextCycleEnd?: Date
  carried?: number
  nextStatementTotal?: number
  heldNext?: number
  heldLater?: number
}

/**
 * A credit card's statement, as a bill.
 *
 * ── Why this is derived and not a row in `recurring` ──
 *
 * The obvious implementation is to write a real recurring record per card and
 * let the Bills page render it like any other. It does not work, and the
 * reason is worth writing down so nobody tries it again: `postRecurringCharge`
 * posts an EXPENSE. A card statement is not an expense - every peso in it was
 * already booked as one when you swiped - so paying it that way would count
 * the whole month's spending a second time and charge it to whatever category
 * the fake bill carried.
 *
 * A card payment is a TRANSFER, which is a different verb with different
 * arithmetic, so the row is computed on read and its action opens the transfer
 * form instead. Nothing is stored, nothing syncs, and a card that owes nothing
 * simply does not appear.
 *
 * ── What "due" means here ──
 *
 * The statement that has already CLOSED, not the charges still accumulating.
 * Those are on next month's bill and asking for them now would be wrong. So
 * the figure is `stmtOutstanding` - what the closed statement still wants -
 * and not `currentBalance`, which includes everything charged since the cutoff.
 */

/**
 * The date a closed statement has to be paid by: the first time the due day
 * comes round AFTER the statement closes.
 *
 * ── This used to be off by a month, in the dangerous direction ──
 *
 * It always put the due day in the month after the close, on the premise that
 * "every PH issuer" works that way. They do not. An issuer gives a grace
 * period of roughly twenty days from the statement, and whether that lands in
 * the same month or the next depends on the statement day:
 *
 *   closes Sep 15, due the 5th   ->  Oct 5    next month (5 comes before 15)
 *   closes Sep 5,  due the 25th  ->  Sep 25   SAME month (25 comes after 5)
 *
 * The old rule said Oct 25 for the second one. It told somebody they had a
 * month longer than they did, which is precisely how a card gets paid late -
 * a late fee and a month of interest, on the figure this app exists to get
 * right. Two plans in a row named it the highest-value fix on the list.
 *
 * "First occurrence after the close" is right for any grace period under a
 * month, which is every card; a period of a month or more would be the only
 * thing that could make a same-month due day mean next month instead.
 *
 * ── Clamped, on the candidate and not the input ──
 *
 * A due day of 31 is the 30th in a 30-day month and the 28th in February. The
 * comparison uses the CLAMPED day: a statement closing on 28 Feb with a due
 * day of 30 must not read as "the 28th, same month" - that is the closing day
 * itself - so it moves to 30 March.
 *
 * ── It may return a date in the past ──
 *
 * On purpose. `nextDueDate()` always answers with a future occurrence, which
 * would make an overdue card look punctual - the reason this is separate.
 *
 * features/reports/lib/reportData.ts had its own copy of the old rule, with no clamping at
 * all; it calls this now, so the PDF and the app cannot disagree again.
 */
export function statementDueDate(cycleEnd: Date, dueDay?: number | null): Date | null {
  if (!dueDay || dueDay < 1 || dueDay > 31) return null
  const y = cycleEnd.getFullYear()
  const m = cycleEnd.getMonth()
  const closedOn = cycleEnd.getDate()

  /** The due day, clamped into month `mm` of year `yy`. */
  const inMonth = (yy: number, mm: number) => {
    const last = new Date(yy, mm + 1, 0).getDate()
    return new Date(yy, mm, Math.min(dueDay, last), 23, 59, 59, 999)
  }

  const sameMonth = inMonth(y, m)
  return sameMonth.getDate() > closedOn ? sameMonth : inMonth(y, m + 1)
}

/**
 * The statement a charge dated `date` lands on, and the day that statement
 * is due.
 *
 * The cycle is the one running on that date: getNextCycleRange asked as of
 * the charge's own day, which is how getCreditStatus sorts every charge into
 * a statement. So what the expense form says a payment will be billed on is
 * what the card's page then shows it on.
 *
 * It exists for installments. A plan's first payment used to be asked for as
 * "First payment", and the natural answer to that is the day you pay - the
 * due date - which is a statement too late: due Oct 5 for a card whose cycle
 * runs Aug 26 to Sep 25 lands in the Sep 26 cycle, due Nov 5, and every month
 * of the plan after it moves with it. The form asks for the purchase date now
 * and shows this beside it, so a date that lands on the wrong bill says so
 * before it is saved.
 *
 * @param account
 *   cutoffDate: the day a cycle starts, or statementDate when there is none
 *   (see cutoffDayOf); neither bills by calendar month;
 *   dueDate: the day of the month it is due (none: `due` is null)
 */
export function statementFor(
  account:
    | {
        cutoffDate?: number | string | null
        statementDate?: number | string | null
        dueDate?: number | string | null
      }
    | null
    | undefined,
  date: Date,
): { cycleStart: Date; cycleEnd: Date; due: Date | null } {
  const { cycleStart, cycleEnd } = getNextCycleRange(cutoffDayOf(account) ?? 0, date)
  return { cycleStart, cycleEnd, due: statementDueDate(cycleEnd, Number(account?.dueDate) || undefined) }
}

/**
 * The due date a card is working towards right now.
 *
 * The closed statement's while it still owes anything - even once that date
 * has passed, because that is the payment that is late - and otherwise the
 * statement now running. What it replaces, on the card faces and the payment
 * sheet, was the next time the due DAY comes round on the calendar: on the
 * due date itself that is already next month, so a card owing money today
 * said "Due Oct 25" on the one day it mattered most.
 *
 * Nothing once the running statement is already covered by money paid ahead:
 * an installment paid off early still sat on the card face as "Due Jan 5".
 *
 * @param status  what getCreditStatus returns
 */
export function upcomingDueDate(status: StatusLike | null | undefined, dueDay: number | null | undefined): Date | null {
  if (!status || !dueDay) return null
  const closed = (status.stmtOutstanding ?? 0) > 0
  if (!closed && paidAhead(status) > 0 && nextBillLeft(status) <= 0) return null
  const end = closed ? status.cycleEnd : status.nextCycleEnd
  return end ? statementDueDate(end, dueDay) : null
}

/** Below this a figure is a rounding crumb, not money. */
const EPS = 0.005

/**
 * Money on the card beyond everything billed so far: a payment made before
 * the bills it was for. It is what getCreditStatus's `carried` is when it goes
 * below zero, and it pays the next statements as they close. With it, what
 * was paid for charges still to be billed (paidFor.ts).
 *
 * @param status  what getCreditStatus returns
 */
export function paidAhead(
  status: { carried?: number; heldNext?: number; heldLater?: number } | null | undefined,
): number {
  const c = Math.max(0, -(status?.carried ?? 0)) + (status?.heldNext ?? 0) + (status?.heldLater ?? 0)
  return c > EPS ? Math.round(c * 100) / 100 : 0
}

/**
 * What the statement now running will still ask for once it closes: its
 * charges less anything paid ahead. Not the closed statement, which is
 * `stmtOutstanding`, and not the months of a plan billed after it.
 *
 * @param status  what getCreditStatus returns
 */
export function nextBillLeft(
  status: { carried?: number; nextStatementTotal?: number; heldNext?: number } | null | undefined,
): number {
  // Not what was paid for a month after it: that comes off its own bill.
  const left = (status?.nextStatementTotal ?? 0) - (status?.heldNext ?? 0) - Math.max(0, -(status?.carried ?? 0))
  return left > EPS ? Math.round(left * 100) / 100 : 0
}

/**
 * Whole days from `today` to `due`; negative once it has passed.
 */
export function daysToDue(due: Date | null, today: Date): number | null {
  if (!due) return null
  const a = new Date(today)
  a.setHours(0, 0, 0, 0)
  const b = new Date(due)
  b.setHours(0, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

/** When a card is due, in words. */
export interface CardDue {
  /** "Due Dec 15", "Due today", "8 days overdue" */
  text: string
  /** Its day has passed with the statement still owing. */
  late: boolean
  /** "Dec 15" */
  date: string
}

/**
 * What a card says about its due date, everywhere it says it.
 *
 * A date that has passed used to be printed like any other - "Due Dec 15" on
 * the 23rd, on the one card that needed looking at - because the face showed
 * the statement's date without asking which side of today it was on.
 *
 * Null with nothing due: no due day, or the next bill already covered.
 *
 * @param status  what getCreditStatus returns
 */
export function cardDue(
  status: StatusLike | null | undefined,
  dueDay: number | null | undefined,
  now: Date = new Date(),
): CardDue | null {
  const on = upcomingDueDate(status, dueDay)
  const days = daysToDue(on, now)
  if (!on || days == null) return null
  const date = on.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  const { text, late } = dueWords(on, now)
  return { text, late, date }
}

/**
 * One virtual bill per credit card that still owes something.
 */
export function creditCardBills({
  accounts = [],
  transactions = [],
  today = new Date(),
}: {
  accounts?: Account[]
  transactions?: Array<Partial<Transaction>>
  today?: Date
} = {}): CardBill[] {
  const out: CardBill[] = []

  for (const acct of accounts) {
    if (acct.type !== 'credit') continue
    const s = getCreditStatus(acct, transactions, today)
    // Nothing closed, or the closed statement is settled: no bill to show.
    if (s.stmtOutstanding <= 0) continue

    const due = statementDueDate(s.cycleEnd, acct.dueDate)
    const days = daysToDue(due, today)

    out.push({
      /* `kind` is what the Bills page branches on. A real bill has none, so
         an older row cannot be mistaken for a card. */
      kind: 'card',
      id: `card:${acct.name}`,
      account: acct,
      name: acct.name,
      /** What the closed statement still wants. */
      amount: s.stmtOutstanding,
      minimumDue: s.minimumDue,
      /** Everything the card holds, including charges since the cutoff -
       *  shown as context, never as the amount due. */
      totalBalance: s.currentBalance,
      dueDate: due ? due.toISOString() : null,
      daysUntil: days,
      overdue: days != null && days < 0,
      cycleEnd: s.cycleEnd,
    })
  }

  // Soonest first, and a card with no due date set goes last - it cannot be
  // ordered against the others and it is not urgent by omission.
  return out.sort((a, b) => {
    if (a.daysUntil == null) return 1
    if (b.daysUntil == null) return -1
    return a.daysUntil - b.daysUntil
  })
}
