import { receivedAmount } from '@/features/transactions/lib/transferLegs'

import { paidForOf } from './paidFor'

import type { Account, Transaction } from '@/types'

function clampDay(year: number, month: number, day: number) {
  return Math.min(day, new Date(year, month + 1, 0).getDate())
}

/** How many days are in a month. Handles month < 0 and > 11 by rolling. */
function daysInMonth(year: number, month: number) {
  return new Date(year, month + 1, 0).getDate()
}

// End-of-day helper so any transaction time on that date is included
function eod(year: number, month: number, day: number) {
  return new Date(year, month, day, 23, 59, 59, 999)
}

/**
 * The day a card's billing cycle starts, as a day of the month - the number
 * getCycleRange and getNextCycleRange take - or null for a card that bills by
 * calendar month.
 *
 * ── What the two fields mean ──
 *
 * `cutoffDate` is the day a NEW statement starts: charges from that day on go
 * on the next bill (cutoff 15 bills the 15th to the 14th). It is what the
 * whole cycle arithmetic runs on, and it is what the forms ask for.
 *
 * `statementDate` is the day a statement CLOSES. The forms used to offer it as
 * a field of its own and nothing read it, so a card with only that day typed
 * was billed by calendar month as if it had none. It is a fallback now: with
 * no cutoff day, the statement is taken to close on that day and the new one
 * to start on the next - the 31st wraps to the 1st. A cutoff day, when there
 * is one, always wins, so no card that has one changes by a day.
 *
 * Short months: a day the month does not have clamps to its last day, so a
 * statement on the 30th starts its next cycle on the 30th in a 30-day month
 * rather than the 1st. That is the cutoff arithmetic's own rule for a 31st,
 * and is the only place the fallback is a day out.
 *
 * Call this with the ACCOUNT, not `account.cutoffDate`, wherever a cycle is
 * worked out - passing the bare field is what skips the fallback.
 */
export function cutoffDayOf(
  account: { cutoffDate?: number | string | null; statementDate?: number | string | null } | null | undefined,
): number | null {
  const cutoff = Math.trunc(Number(account?.cutoffDate))
  if (cutoff >= 1) return cutoff
  const statement = Math.min(31, Math.trunc(Number(account?.statementDate)))
  if (statement >= 1) return statement >= 31 ? 1 : statement + 1
  return null
}

/**
 * Returns { cycleStart, cycleEnd } for the most recently closed billing cycle.
 * cutoffDay = the first day of a new billing cycle (e.g. 15 → billing runs 15th–14th).
 *
 * cutoff=15, today=May 21  → Apr 15 00:00 – May 14 23:59  (open: May 15–Jun 14)
 * cutoff=15, today=May 10  → Mar 15 00:00 – Apr 14 23:59  (open: Apr 15–May 14)
 *
 * @param cutoffDay  from cutoffDayOf(account); none bills by calendar month
 */
export function getCycleRange(cutoffDay?: number | null, referenceDate = new Date()) {
  const d = cutoffDay ? Math.max(1, Math.min(31, cutoffDay)) : null
  if (!d) {
    /* No cutoff day on the account, so bill by calendar month.

       This returned the CURRENT month, which is not a closed cycle - it is
       the one still running. Everything downstream treats charges before
       cycleStart as already settled, so a card with no cutoff date dropped
       every charge older than the 1st of this month out of its balance, and
       reported that much more available credit than it had. Last month is
       the most recent one that has actually closed. */
    const y = referenceDate.getFullYear(),
      m = referenceDate.getMonth()
    return { cycleStart: new Date(y, m - 1, 1), cycleEnd: eod(y, m - 1, daysInMonth(y, m - 1)) }
  }

  const y = referenceDate.getFullYear()
  const m = referenceDate.getMonth()
  const cd = clampDay(y, m, d)
  const billingStartThisMonth = new Date(y, m, cd)

  if (referenceDate >= billingStartThisMonth) {
    // We're in the billing cycle that started this month on cutoffDay
    // Closed billing: prev month's cutoffDay → this month's (cutoffDay - 1) end-of-day
    const pm = m === 0 ? 11 : m - 1
    const py = m === 0 ? y - 1 : y
    return {
      cycleStart: new Date(py, pm, clampDay(py, pm, d)),
      cycleEnd: eod(y, m, cd - 1),
    }
  } else {
    // Still before the cutoff — in the billing that started last month
    // Closed billing: 2 months ago's cutoffDay → last month's (cutoffDay - 1) end-of-day
    const pm = m === 0 ? 11 : m - 1
    const py = m === 0 ? y - 1 : y
    const p2m = pm === 0 ? 11 : pm - 1
    const p2y = pm === 0 ? py - 1 : py
    return {
      cycleStart: new Date(p2y, p2m, clampDay(p2y, p2m, d)),
      cycleEnd: eod(py, pm, clampDay(py, pm, d) - 1),
    }
  }
}

/**
 * Returns { cycleStart, cycleEnd } for the currently-accumulating (open) cycle.
 * Starts on cutoffDay of this (or next) month, ends on (cutoffDay - 1) end-of-day of the following month.
 *
 * @param cutoffDay  from cutoffDayOf(account); none bills by calendar month
 */
export function getNextCycleRange(cutoffDay?: number | null, referenceDate = new Date()) {
  const d = cutoffDay ? Math.max(1, Math.min(31, cutoffDay)) : null
  if (!d) {
    /* The month now accumulating, to match the closed cycle above.

       This was two bugs in one line. It started the open cycle NEXT month,
       leaving this month in no cycle at all, and it ended it with
       `new Date(y, m + 2, 0).getDate()` - the last day of month m+1 - handed
       back as a day number in month m+2, which overflows. The window it
       produced ran 56 to 62 days in every month of the year, so "next
       statement" quietly covered two bills' worth of charges. */
    const y = referenceDate.getFullYear(),
      m = referenceDate.getMonth()
    return { cycleStart: new Date(y, m, 1), cycleEnd: eod(y, m, daysInMonth(y, m)) }
  }

  const { cycleEnd } = getCycleRange(cutoffDay, referenceDate)
  const nextStart = new Date(cycleEnd.getFullYear(), cycleEnd.getMonth(), cycleEnd.getDate() + 1)
  const sm = nextStart.getMonth(),
    sy = nextStart.getFullYear()
  const em = sm === 11 ? 0 : sm + 1
  const ey = sm === 11 ? sy + 1 : sy
  return {
    cycleStart: nextStart,
    cycleEnd: eod(ey, em, clampDay(ey, em, d) - 1),
  }
}

/**
 * Single source of truth for a credit account's standing.
 *
 * Three windows matter:
 *   thisTotal          — charges inside the statement cycle that most recently
 *                        closed; this is what's actually due.
 *   nextStatementTotal — charges that fall inside the cycle now accumulating,
 *                        i.e. what the NEXT bill will actually ask for.
 *   laterTotal         — charges dated beyond that cycle. An installment plan
 *                        writes every month's charge up front, so these are
 *                        committed but will not appear on the next bill.
 *
 * `nextTotal` is the sum of the last two and is deliberately unbounded: the
 * issuer locks the whole plan against the limit at purchase, so every future
 * amortisation has to reduce available credit today even though it will not be
 * billed for months. currentBalance and availableCredit are built from it.
 *
 * That total is therefore right for "how much credit is left" and wrong for
 * anything labelled "next statement" — a six-month plan made the next bill
 * look like the entire remaining plan. Display code wants nextStatementTotal;
 * only the limit math wants nextTotal.
 *
 * Payments only count after `cycleEnd`. A payment made before the cutoff was
 * settling the *previous* statement — crediting it against this one would
 * double-count it and make the card look paid when it isn't. The exception is
 * a payment that names the charge it was for (paidFor.ts), an installment paid
 * early: it counts on that charge's own statement, whenever it was made.
 *
 * @param account       A credit account row.
 * @param txs           Any transaction list; filtered by account here.
 * @param referenceDate "Now", for testing or historical views.
 */
/**
 * The next time a day-of-month comes around, as a Date.
 *
 * Lives here rather than in features/accounts/components/Accounts.tsx because the Dashboard needs it
 * too, and Dashboard is the one eagerly-loaded route: importing it from
 * Accounts.tsx would drag that whole module - dnd-kit, react-image-crop and
 * the account form - into the initial bundle, which is precisely what App.tsx
 * lazy-loads Accounts to avoid.
 *
 * Today counts as passed, so a due date of "the 10th" on the 10th returns next
 * month. That is deliberate for a bill you have presumably already paid, and
 * it matches what the account cards have always shown.
 */
export function nextDueDate(dayOfMonth: number | null | undefined, now = new Date()) {
  if (!dayOfMonth || dayOfMonth < 1 || dayOfMonth > 31) return null
  let d = new Date(now.getFullYear(), now.getMonth(), dayOfMonth)
  if (d <= now) d = new Date(now.getFullYear(), now.getMonth() + 1, dayOfMonth)
  return d
}

/** The credit account's standing; see the note above nextDueDate. */
export function getCreditStatus<T extends Partial<Transaction>>(
  account: Partial<Account> | null | undefined,
  txs: T[] | null | undefined,
  referenceDate = new Date(),
) {
  const cutoff = cutoffDayOf(account)
  const { cycleStart, cycleEnd } = getCycleRange(cutoff, referenceDate)
  // The cycle now accumulating. Its end is the boundary between "on the next
  // bill" and "committed, but for a later bill".
  const { cycleEnd: nextCycleEnd } = getNextCycleRange(cutoff, referenceDate)
  const name = account?.name

  const thisCharges: T[] = []
  const nextCharges: T[] = []
  const nextStatementCharges: T[] = []
  const laterCharges: T[] = []
  const payments: T[] = []
  /* Everything billed on a statement before this one, and everything paid
     before this cycle opened. Both used to be discarded. */
  const priorCharges: T[] = []
  const priorPayments: T[] = []
  /* Paid already, for charges not billed yet: held for their own bills, so
     they take nothing off the one there is to pay now. */
  const heldNextPayments: T[] = []
  const heldLaterPayments: T[] = []
  let heldNext = 0
  let heldLater = 0
  // Paid before this statement closed, for a charge on it.
  let early = 0
  // The parts of the payments above that stay ordinary ones, by when they were made.
  let priorPaid = 0
  let sincePaid = 0
  const paidFor = paidForOf(name, txs)

  // Single pass. The previous copies of this ran three or four .filter()
  // sweeps over every transaction, per card, on every render.
  for (const tx of txs ?? []) {
    /* Money taken OUT of the card by a transfer - a cash advance, a top-up
       paid by card - is borrowed exactly like a purchase is. It used to be
       ignored: the cash arrived, the card never owed it, and net worth rose
       by the amount of the loan. */
    const isCharge =
      (tx.type === 'expense' && tx.account === name) || (tx.type === 'transfer' && tx.fromAccount === name)
    const isPayment = (tx.type === 'inflow' && tx.account === name) || (tx.type === 'transfer' && tx.toAccount === name)
    if (!isCharge && !isPayment) continue

    // tx.date is a UTC ISO string. new Date() restores the exact instant, which
    // is what the local-time cycle boundaries need to compare against; slicing
    // the string to YYYY-MM-DD instead would shift any PH-morning transaction
    // back a day.
    const d = new Date(tx.date!)

    if (isCharge) {
      if (d >= cycleStart && d <= cycleEnd) thisCharges.push(tx)
      else if (d > cycleEnd) {
        nextCharges.push(tx)
        // Same charge, split by which bill it will land on.
        if (d <= nextCycleEnd) nextStatementCharges.push(tx)
        else laterCharges.push(tx)
      } else {
        // Billed on an EARLIER statement. It used to be dropped here, on the
        // assumption that an older statement had been settled - see the note
        // over billedTotal below for what that cost.
        priorCharges.push(tx)
      }
      continue
    }

    /* A payment counts for what reached the card. For a transfer from an
       account in another currency that is its received leg, not the figure
       that left the source - see features/transactions/lib/transferLegs.ts. An
       inflow on the card (a refund) is in the card's own currency already. */
    let rest = tx.type === 'transfer' ? receivedAmount(tx) : (tx.amount ?? 0)
    const named = paidFor.get(tx)
    if (named && named.at > cycleEnd.getTime()) {
      rest -= named.amount
      if (named.at <= nextCycleEnd.getTime()) {
        heldNext += named.amount
        heldNextPayments.push(tx)
      } else {
        heldLater += named.amount
        heldLaterPayments.push(tx)
      }
      // All of it is for that charge: it is no part of any other bill.
      if (rest < 0.005) continue
    } else if (named && named.at >= cycleStart.getTime() && d <= cycleEnd) {
      rest -= named.amount
      early += named.amount
      payments.push(tx)
      if (rest < 0.005) continue
    }

    if (d > cycleEnd) {
      payments.push(tx)
      sincePaid += rest
    } else {
      priorPayments.push(tx)
      priorPaid += rest
    }
  }

  const sum = (arr: T[]) => arr.reduce((s, tx) => s + (tx.amount ?? 0), 0)
  const thisTotal = sum(thisCharges)
  const nextTotal = sum(nextCharges)
  const nextStatementTotal = sum(nextStatementCharges)
  const laterTotal = sum(laterCharges)
  const totalPayments = sincePaid + early

  /* ── The carried balance ──────────────────────────────────────────────────

     Everything ever billed, against everything ever paid. This is the whole
     of the fix for a card that forgot its own debt.

     What it replaces: `thisTotal - totalPayments`, a single cycle's charges
     against the payments made since that cycle closed. Anything outside that
     window did not exist, so an unpaid statement DISAPPEARED at the next
     cutoff - a ₱10,000 balance you never paid read as ₱10,000 owed in
     September and ₱0 owed in October, with the full credit limit available
     again. Partial payments lost their shortfall the same way, and an
     overpayment's credit was thrown away rather than carried.

     Nothing here needs a new field on a transaction or a new table. The rows
     were always right; only the window was wrong. */
  const billedTotal = sum(priorCharges) + thisTotal
  const paidTotal = priorPaid + totalPayments
  /* What was already on the card when this statement opened its bill: money
     paid over on the ones before. It comes off this one, so the page counts it
     as paid - "Left to pay" went down by it while "paid" said nothing had been. */
  const creditIn = Math.max(0, priorPaid - sum(priorCharges))

  /* Three states, where there used to be two.

     `totalPayments >= thisTotal` is also true of 0 >= 0, so a cycle that
     billed nothing came back "paid" and the account page put a green tick
     on a statement that had never asked for anything. Whether a bill EXISTS
     and whether it is SETTLED are separate questions.

     The balance math keeps using the settled test by itself, so none of
     this changes a single peso - `stmtSettled` is exactly the old flag. */
  const hasStatement = thisTotal > 0
  /* Owed on everything billed so far, which can go NEGATIVE - that is an
     overpayment sitting on the card as a credit, and it is real money that
     has to survive into next month rather than being rounded away. */
  const carried = billedTotal - paidTotal
  const stmtSettled = carried <= 0
  const stmtPaid = hasStatement && stmtSettled
  const stmtOutstanding = Math.max(0, carried)

  /* What the issuer would actually ask for by the due date. The account's
     stored minimum, but never more than is still owed on the closed
     statement - and nothing at all once that statement is settled, or when
     there was never one. A 150 peso statement cannot carry a 200 peso
     minimum either. */
  const minimumDue = Math.min(account?.minimumPayment ?? 0, stmtOutstanding)
  /* What the card is holding right now: what is still owed on everything
     billed, plus everything charged since the cutoff that has not been billed
     yet. Clamped at zero only at the very end, so an overpaid card offsets
     new charges instead of showing them at full value. */
  const signedBalance = carried + nextTotal - heldNext - heldLater
  const currentBalance = Math.max(0, signedBalance)
  /* The same, unclamped: below zero the card owes YOU - an overpayment's
     credit. "Balance used" cannot be negative, but net worth has to count
     the credit, or overpaying a card by ₱3,000 made the ₱3,000 vanish.
     That is `signedBalance`, above. */

  return {
    cycleStart,
    cycleEnd,
    nextCycleEnd,
    thisCharges,
    nextCharges,
    nextStatementCharges,
    laterCharges,
    payments,
    priorCharges,
    priorPayments,
    heldNextPayments,
    heldLaterPayments,
    /** Paid early for a charge on the next statement, and for ones after it. */
    heldNext,
    heldLater,
    /** Which charge each payment was for, where it says. */
    paidFor,
    // nextTotal === nextStatementTotal + laterTotal, by construction.
    thisTotal,
    nextTotal,
    nextStatementTotal,
    laterTotal,
    totalPayments,
    /** Of what is paid on this statement: from credit left by the ones before, and early for a charge on it. */
    creditIn,
    early,
    /* billedTotal/paidTotal are the running figures; `carried` is what they
       come to, signed - negative means the card owes YOU. */
    billedTotal,
    paidTotal,
    carried,
    stmtPaid,
    hasStatement,
    stmtOutstanding,
    minimumDue,
    currentBalance,
    signedBalance,
    availableCredit: (account?.creditLimit ?? 0) - currentBalance,
  }
}
