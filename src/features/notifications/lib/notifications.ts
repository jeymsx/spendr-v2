import { investmentStatus, STALE_AFTER_DAYS } from '@/features/accounts/lib/investments'
import { loanStatus } from '@/features/accounts/lib/loans'
import { achievementDef } from '@/features/achievements/lib/achievements'
import { challengeDef } from '@/features/achievements/lib/challenges'
import { billCategories } from '@/features/budget/lib/billLimits'
import { budgetLevel, isBudgeted, BUDGET_NEAR_PCT } from '@/features/budget/lib/budgetLevels'
import { effectiveLimit } from '@/features/budget/lib/rollover'
import { isoDay } from '@/features/payday/lib/days'
import { plainMoney, untilWords } from '@/features/payday/lib/leftWords'
import { PLAN_URL } from '@/features/payday/lib/planLink'
import { addMonths, monthKeyOf, wrappedMessage } from '@/features/recap/lib/recap'
import { isBillRecurring, parseDateLocal } from '@/features/recurring/lib/recurring'
import { dueTransfers, MOVE_URL, transferMessage } from '@/features/recurring/lib/transfers'
import { isFlowRow, isLimitSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { weekBody, weekTitle, weekUrl } from '@/features/week/lib/weekWords'
import { isReady, readyAt, wishBody } from '@/features/wishlist/lib/wishes'
import { currencyOfAccountName, txBase } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { txMonthKey } from '@/shared/lib/txDate'

import { cardStatements, cardUrl, CARD_LEAD_DAYS, REMINDER_HOUR, stableKey } from './reminders'

import type { buildForecast } from '@/features/insights/lib/forecast'
import type { Landed, PayPeriod } from '@/features/payday/lib/payPeriod'
import type { WeekLook } from '@/features/week/lib/weekLook'
import type { Account, Category, ChallengeRow, Recurring, Transaction, WishRow } from '@/types'

/**
 * What belongs in the notifications list, worked out from the ledger.
 *
 * ── Derived, then kept ──
 *
 * Nothing here is a log the app has to remember to write to. Every event is
 * recomputed from data the app already has - a card's statement, a bill's
 * date, a category's spending - and given an id that names it for good:
 * "budget:<category>:2026-09:80" happens once, whatever recomputes it. The
 * store (db/notifications.ts) records each id the first time it appears and
 * never again, so the list keeps its history - a card paid off does not make
 * last week's "due in 3 days" vanish - without any of the thirty places that
 * write a transaction having to know notifications exist.
 *
 * ── The latest word on each thing ──
 *
 * A card has three moments - three days before, the day, the day after - and
 * a budget two. Only the one that is current is offered. Opened daily, the
 * list gets each in turn, because the store keeps what it has already been
 * given; opened for the first time in a week, it gets "is overdue" and not
 * the three-line history of how it got there.
 *
 * ── The same words and dates as the push reminders ──
 *
 * Card and bill wording matches features/notifications/lib/reminders.ts, and the dates come from the
 * same cardStatements over the same rows, scheduled ones included - a
 * payment set for tomorrow silences both - so the lock screen and this list
 * never disagree.
 *
 * ── Only what has happened ──
 *
 * An event is offered once its time has come and for FEED_WINDOW_DAYS after.
 * "Due in 3 days" appears three days before, not the moment the statement
 * closes; an old month's budget alert is not dug up on a new phone.
 */

export const FEED_WINDOW_DAYS = 35
/** How old the last backup file may get before the bell asks for another. */
export const BACKUP_STALE_DAYS = 14
/** Entries a ledger needs before a backup of it is worth asking for. */
export const BACKUP_MIN_ENTRIES = 10

const DAY_MS = 864e5

export type NotificationKind =
  | 'card-due'
  | 'card-overdue'
  | 'bill-due'
  | 'bill-overdue'
  | 'transfer-due'
  | 'budget-warn'
  | 'budget-over'
  | 'badge'
  | 'milestone'
  | 'challenge'
  | 'recap'
  | 'whats-new'
  | 'loan-due'
  | 'investment-stale'
  | 'forecast-floor'
  | 'forecast-short'
  | 'backup-stale'
  | 'wish-ready'
  | 'payday'
  | 'week'

export interface FeedItem {
  id: string
  kind: NotificationKind
  /** ISO instant the event happened */
  at: string
  title: string
  body: string
  /** where tapping it goes; null for an in-place action */
  url: string | null
  /** a budget alert's category, by name - so a pass
   *  that finds several can name them in one toast (freshBudgetToast) */
  category?: string
  /** true for news that is not news to this person -
   *  a badge written silently because it was already true - so it is kept as
   *  read rather than lighting the bell */
  quiet?: boolean
}

const at9 = (d: Date, days = 0) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + days, REMINDER_HOUR)

const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

/** "Sep 24". */
const shortDate = (d: Date) => d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/**
 * Of a thing's moments, the last one whose time has come.
 *
 * @param stages  in order
 */
function latest(stages: FeedItem[], nowMs: number): FeedItem | null {
  let pick: FeedItem | null = null
  for (const s of stages) if (Date.parse(s.at) <= nowMs) pick = s
  return pick
}

/** What the list is worked out from. */
export interface NotificationInput {
  accounts?: Account[]
  /** every row, scheduled ones too */
  transactions?: Transaction[]
  recurring?: Recurring[]
  categories?: Category[]
  badges?: Array<{ key: string; earnedAt?: string | null; silent?: boolean }>
  /** stored challenge attempts */
  challenges?: ChallengeRow[]
  /** the wishlist, for the ones whose wait is over */
  wishes?: WishRow[]
  globalRollover?: boolean
  /** this release, dated when this device first had it - null when there is
   *  nothing to announce (see releaseSeenAt) */
  whatsNew?: { version: string; headline: string; at: string } | null
  /** the next 30 days, when the caller has worked it out - for the warning
   *  that money runs short, or under the floor */
  forecast?: ReturnType<typeof buildForecast> | null
  /** pay that has just come in and is not planned yet (payday/lib/leftWords freshPay),
   *  with the payday it runs to */
  payday?: { landed: Landed; period: PayPeriod } | null
  /** the week that just ended, and the morning to say so (week/lib/weekTime.ts): null when the
   *  summary is turned off, or there is too little to go by */
  week?: { look: WeekLook; on: Date } | null
  /** when a backup file was last saved, or null for never; undefined leaves
   *  the reminder out */
  lastBackup?: string | null
  now?: Date
}

/** @returns  newest first */
export function collectNotifications({
  accounts = [],
  transactions = [],
  recurring = [],
  categories = [],
  badges = [],
  challenges = [],
  wishes = [],
  globalRollover = false,
  whatsNew = null,
  forecast = null,
  payday = null,
  week = null,
  lastBackup = undefined,
  now = new Date(),
}: NotificationInput = {}): FeedItem[] {
  const nowMs = now.getTime()
  const floor = nowMs - FEED_WINDOW_DAYS * DAY_MS
  const out: FeedItem[] = []
  const offer = (item: FeedItem | null) => {
    const t = item ? Date.parse(item.at) : NaN
    if (item && Number.isFinite(t) && t <= nowMs && t >= floor) out.push(item)
  }

  const nowIso = now.toISOString()
  const posted = transactions.filter(t => t && (t.date ?? '') <= nowIso)

  // ── Cards ──
  for (const acct of accounts) {
    if (acct?.type !== 'credit' || !acct.dueDate) continue
    const key = stableKey(acct)
    const cur = acct.currency || currencyOfAccountName(acct.name)
    const url = cardUrl(acct)
    for (const { due, amount } of cardStatements(acct, transactions, now)) {
      const body = amount != null ? `${fmt(amount, cur)} to pay` : 'Check your statement for the amount'
      const id = `card:${key}:${ymd(due)}`
      offer(
        latest(
          [
            {
              id: `${id}:early`,
              kind: 'card-due',
              at: at9(due, -CARD_LEAD_DAYS).toISOString(),
              title: `${acct.name} due in ${CARD_LEAD_DAYS} days`,
              body,
              url,
            },
            {
              id: `${id}:due`,
              kind: 'card-due',
              at: at9(due).toISOString(),
              title: `${acct.name} due today`,
              body,
              url,
            },
            // Only a statement with a known figure can be late; the running one has not closed.
            ...(amount != null
              ? [
                  {
                    id: `${id}:overdue`,
                    kind: 'card-overdue' as const,
                    at: at9(due, 1).toISOString(),
                    title: `${acct.name} is overdue`,
                    body: `${fmt(amount, cur)} left to pay`,
                    url,
                  },
                ]
              : []),
          ],
          nowMs,
        ),
      )
    }
  }

  // ── Bills ──
  for (const bill of recurring) {
    // Bills only: a salary is not "due", and nobody needs telling it is late.
    if (!bill || bill.active === false || !bill.nextDate || !isBillRecurring(bill)) continue
    const date = String(bill.nextDate).slice(0, 10)
    const d = parseDateLocal(date)
    if (!d) continue
    const key = stableKey(bill)
    const amountLine = [
      bill.amount > 0 ? fmt(bill.amount, currencyOfAccountName(bill.account)) : null,
      bill.account ? `from ${bill.account}` : null,
    ]
      .filter(Boolean)
      .join(' ')
    offer(
      latest(
        [
          {
            id: `bill:${key}:${date}:due`,
            kind: 'bill-due',
            at: at9(d).toISOString(),
            title: `${bill.name} due today`,
            body: amountLine,
            url: '/recurring',
          },
          // Still not posted the day after: nextDate only moves once it is.
          {
            id: `bill:${key}:${date}:overdue`,
            kind: 'bill-overdue',
            at: at9(d, 1).toISOString(),
            title: `${bill.name} is overdue`,
            body: `Due ${shortDate(d)}. Post it once it's paid.`,
            url: '/recurring',
          },
        ],
        nowMs,
      ),
    )
  }

  /* ── Transfers ──
     One item for everything due to move, from 9 on the day of the earliest:
     the payday's moves are one thing to do. It stays until they are moved
     or skipped, since nextDate only moves once they are, and its id names
     every transfer and date in it, so a new one due makes a new item. */
  const toMove = dueTransfers(recurring, ymd(now))
  if (toMove.length) {
    const first = parseDateLocal(toMove[0].nextDate)
    if (first) {
      const ids = toMove.map(r => `${stableKey(r)}:${r.nextDate.slice(0, 10)}`).join(',')
      offer({
        id: `move:${ids}`,
        kind: 'transfer-due',
        at: at9(first).toISOString(),
        ...transferMessage(toMove),
        url: MOVE_URL,
      })
    }
  }

  // ── Loans: three days before, on the day, and the day after if still open ──
  for (const acct of accounts) {
    if (acct?.type !== 'loan' || !acct.dueDate || !((acct.minimumPayment ?? 0) > 0)) continue
    const s = loanStatus(acct, transactions, now)
    if (!s.nextDue || !(s.owed > 0.005) || !s.next) continue
    const key = stableKey(acct)
    const id = `loan:${key}:${ymd(s.nextDue)}`
    const amount = fmt(s.next.amount, acct.currency || currencyOfAccountName(acct.name))
    const body = `${amount} to pay`
    const url = acct.id != null ? `/accounts/${acct.id}` : '/accounts'
    offer(
      latest(
        [
          {
            id: `${id}:early`,
            kind: 'loan-due',
            at: at9(s.nextDue, -CARD_LEAD_DAYS).toISOString(),
            title: `${acct.name} due in ${CARD_LEAD_DAYS} days`,
            body,
            url,
          },
          {
            id: `${id}:due`,
            kind: 'loan-due',
            at: at9(s.nextDue).toISOString(),
            title: `${acct.name} due today`,
            body,
            url,
          },
          // Still open the day after: loanStatus keeps a missed installment as nextDue until it is paid.
          {
            id: `${id}:overdue`,
            kind: 'loan-due',
            at: at9(s.nextDue, 1).toISOString(),
            title: `${acct.name} is overdue`,
            body: `${amount} left to pay`,
            url,
          },
        ],
        nowMs,
      ),
    )
  }

  // ── Investments: once a value is old, say so - once per value ──
  for (const acct of accounts) {
    if (acct?.type !== 'investment') continue
    const s = investmentStatus(acct, transactions, now)
    if (!s.valuedAt) continue
    const staleAt = at9(s.valuedAt, STALE_AFTER_DAYS + 1)
    offer({
      id: `invest:${stableKey(acct)}:${ymd(s.valuedAt)}`,
      kind: 'investment-stale',
      at: staleAt.toISOString(),
      title: `Time to update ${acct.name}`,
      body: `Its value is from ${shortDate(s.valuedAt)}.`,
      url: acct.id != null ? `/accounts/${acct.id}` : '/accounts',
    })
  }

  // ── The forecast: money running short, or under the floor, in the next 30 days ──
  /* Once a month per warning, not once per date: the tightest day moves a
     little every time something is logged, and a new notification each time
     it did would be noise about the same fact. */
  if (forecast) {
    const month = monthKeyOf(now)
    // Dated 9 this morning, or now if that is still to come.
    const at = new Date(Math.min(nowMs, at9(now).getTime())).toISOString()
    if (forecast.firstNegative) {
      offer({
        id: `forecast:short:${month}`,
        kind: 'forecast-short',
        at,
        title: `Money could run short on ${shortDate(forecast.firstNegative.date)}`,
        body: 'See what is coming up.',
        url: '/insights/forecast',
      })
    } else if (forecast.firstBelowFloor) {
      offer({
        id: `forecast:floor:${month}`,
        kind: 'forecast-floor',
        at,
        title: `Below your floor on ${shortDate(forecast.firstBelowFloor.date)}`,
        body: 'See what is coming up.',
        url: '/insights/forecast',
      })
    }
  }

  // ── Pay that came in: once for each payday, by the day it landed ──
  if (payday) {
    const { landed, period } = payday
    offer({
      id: `payday:${isoDay(landed.date)}`,
      kind: 'payday',
      // Pay has a day and no hour: today's is dated when it is first seen.
      at: (dayHeading(landed.date, now) === 'Today' ? now : at9(landed.date)).toISOString(),
      title: 'Your pay is in',
      body: `Plan the ${plainMoney(landed.amount)} ${untilWords(period, now)}`,
      url: PLAN_URL,
    })
  }

  // ── The week that just ended: once, and never the day pay comes in ──
  if (week) {
    offer({
      id: `week:${isoDay(week.look.from)}`,
      kind: 'week',
      at: at9(week.on).toISOString(),
      title: weekTitle(week.look),
      body: weekBody(week.look),
      url: weekUrl(week.look.from),
    })
  }

  // ── Backups: a file of your own once the last one is two weeks old ──
  /* Sync is not a backup: on 2026-09-28 a fresh laptop's sync wrote zeros
     over three balances and every budget limit, and the newest backup file
     was two weeks old. So once one is BACKUP_STALE_DAYS old - or, never
     having saved one, that long after the first entry - the bell says so:
     once when it goes stale, then once a month while it stays that way.
     Not for a ledger too small to be worth a file. */
  if (lastBackup !== undefined && posted.length >= BACKUP_MIN_ENTRIES) {
    const first = posted.reduce((m, t) => (t.date && t.date < m ? t.date : m), nowIso)
    const since = lastBackup ? new Date(lastBackup) : new Date(first)
    const staleAt = at9(since, BACKUP_STALE_DAYS)
    if (Number.isFinite(staleAt.getTime()) && staleAt.getTime() <= nowMs) {
      /* Dated when it is first said, which is what makes it news. Dated the
         day it went stale, or the 1st, it was filed under a day already
         looked at: no dot, and below everything newer in the list. The list
         keeps the first date it was given (db/notifications.ts). */
      const sameYear = since.getFullYear() === now.getFullYear()
      offer({
        id: `backup:${lastBackup ? ymd(since) : 'never'}:${monthKeyOf(now)}`,
        kind: 'backup-stale',
        at: now.toISOString(),
        title: 'Time for a backup',
        body: lastBackup
          ? `Your last one was ${sameYear ? shortDate(since) : since.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}.`
          : 'You have not saved one yet.',
        url: '/settings/backup',
      })
    }
  }

  // ── Budgets: this month and last, so a crossing late on the 31st survives the 1st ──
  const thisMonth = monthKeyOf(now)
  const months = [addMonths(thisMonth, -1), thisMonth]
  for (const e of budgetCrossings({ categories, transactions: posted, months, globalRollover, recurring })) offer(e)

  // ── Badges and milestones: both stored in `badges`, told apart by their definition ──
  /* A first pass awards every level a ledger already qualifies for, at once
     and silently: a fourteen-day streak brings the three- and seven-day
     levels with it. As old news they would bury the feed in read entries, so
     of the quiet ones only each track's highest is listed. A level that was
     celebrated is news in its own right, and always is. */
  const topQuiet = new Map()
  for (const b of badges) {
    const def = achievementDef(b?.key)
    if (!b?.silent || def?.kind !== 'milestone' || !def.track) continue
    if ((def.n ?? 0) > (topQuiet.get(def.track)?.n ?? -Infinity)) topQuiet.set(def.track, def)
  }
  for (const b of badges) {
    const def = achievementDef(b?.key)
    if (!def || !b.earnedAt) continue
    const milestone = def.kind === 'milestone'
    if (b.silent && milestone && topQuiet.get(def.track)?.key !== def.key) continue
    offer({
      /* `badge:` for both, as the ids already recorded are: a key earned
         before milestones existed must not come back as a new event. */
      id: `badge:${b.key}`,
      kind: milestone ? 'milestone' : 'badge',
      at: b.earnedAt,
      title: milestone ? `Milestone: ${def.name}` : `New badge: ${def.name}`,
      body: def.blurb ?? '',
      url: `/achievements?tab=${milestone ? 'milestones' : 'badges'}`,
      ...(b.silent ? { quiet: true } : {}),
    })
  }

  // ── Challenges won ──
  for (const c of challenges) {
    const def = challengeDef(c?.key)
    if (!def || c.status !== 'won' || !c.finishedAt) continue
    offer({
      id: `challenge:${c.syncId ?? c.id}`,
      kind: 'challenge',
      at: c.finishedAt,
      title: `Challenge won: ${def.name}`,
      body: def.win,
      url: '/achievements?tab=challenges',
    })
  }

  // ── A wish whose wait is over: "Still want it?", worded as the push is (features/notifications/lib/reminders.ts) ──
  for (const w of wishes) {
    if (!w || !isReady(w, now)) continue
    // wishes.ts asks for both dates, and reads each with ?. so either may be missing.
    const at = readyAt(w as Parameters<typeof readyAt>[0])
    offer({
      id: `wish:${w.syncId ?? w.id}:${w.coolUntil ?? ''}`,
      kind: 'wish-ready',
      at: at.toISOString(),
      title: `Still want ${w.name}?`,
      body: wishBody(w, at),
      url: '/wishlist',
    })
  }

  // ── The monthly recap, from 9 on the 1st ──
  const lastMonth = months[0]
  const lastHadActivity = spendingRows(posted).some(t => isFlowRow(t) && txMonthKey(t.date) === lastMonth)
  if (lastHadActivity) {
    offer({
      id: `recap:${lastMonth}`,
      kind: 'recap',
      at: new Date(now.getFullYear(), now.getMonth(), 1, REMINDER_HOUR).toISOString(),
      // The month alone, as the push says it: the year is the one that just ended.
      // Wrapped, as every other screen calls it (the id and kind stay `recap`: stored ids must not change).
      ...wrappedMessage(lastMonth),
    })
  }

  // ── This release ──
  if (whatsNew?.version && whatsNew.at) {
    offer({
      id: `whats-new:${whatsNew.version}`,
      kind: 'whats-new',
      at: whatsNew.at,
      title: `What's new in Spendr ${whatsNew.version}`,
      body: whatsNew.headline ?? '',
      url: null,
    })
  }

  return out.sort((a, b) => b.at.localeCompare(a.at) || a.id.localeCompare(b.id))
}

/**
 * The moment each budgeted category reached "near" its limit (80%, from
 * features/budget/lib/budgetLevels.ts - the line every surface shares), or went over it, in
 * each of `months` - the latest of the two, for each.
 *
 * The limit is the EFFECTIVE one, rollover included, exactly as the Budget
 * page shows it - and one that rollover has taken to nothing is over at the
 * first peso, as the Budget page shows it. The moment is the transaction
 * that crossed the line, so the alert is dated when it happened, not when the
 * app next looked. Refunds walk the running total back down, and a category
 * brought back under does not un-cross: it did reach 80%, and saying so later
 * is still true.
 *
 * One pass over the ledger, whatever the number of categories: the rows are
 * bucketed by category first, and rollover is given only its own category's
 * rows. A ledger of twenty thousand rows is walked once, not once a category.
 *
 * A limit that is there for a bill (features/budget/lib/billLimits.ts) is only
 * news once it is passed: rent paid in full is not a warning.
 *
 * @param input  `transactions`: posted rows
 */
export function budgetCrossings({
  categories,
  transactions,
  months,
  globalRollover = false,
  recurring = [],
  priceOf = txBase,
}: {
  categories: Category[] | null | undefined
  transactions: Transaction[]
  months: string[]
  globalRollover?: boolean
  /** The bills, to tell a limit that is there for one. */
  recurring?: Recurring[]
  priceOf?: (tx: Transaction) => number
}): FeedItem[] {
  const budgeted = (categories ?? []).filter(isBudgeted)
  if (!budgeted.length) return []
  // Looked up by a transaction's category, which may be missing.
  const names = new Set<string | null | undefined>(budgeted.map(c => c.name))

  /** every expense, by category */
  const byCategory = new Map<string | null | undefined, Transaction[]>()
  // An installment plan is spent in full the day it was bought (features/transactions/lib/installments).
  for (const t of spendingRows(transactions)) {
    if (!isLimitSpend(t) || !names.has(t.category)) continue
    const list = byCategory.get(t.category) ?? []
    list.push(t)
    byCategory.set(t.category, list)
  }

  const bills = billCategories(categories, recurring)
  const out: FeedItem[] = []
  for (const cat of budgeted) {
    const rows = byCategory.get(cat.name) ?? []
    const key = stableKey(cat)
    for (const month of months) {
      const { effective: limit } = effectiveLimit({ cat, txs: rows, month, globalDefault: globalRollover })
      const inMonth = rows
        .filter(t => txMonthKey(t.date) === month)
        .sort((a, b) => String(a.date).localeCompare(String(b.date)))

      let warn: FeedItem | null = null
      let over: FeedItem | null = null
      let running = 0
      for (const t of inMonth) {
        running += priceOf(t)
        const level = budgetLevel(running, limit, bills.has(cat.name))
        if (!over && level === 'over') {
          over = {
            id: `budget:${key}:${month}:over`,
            kind: 'budget-over',
            at: t.date,
            category: cat.name,
            title: `Over your ${cat.name} budget`,
            body:
              limit > 0 ? `${fmt(running - limit)} over ${fmt(limit)}` : "Nothing left after last month's overspend",
            url: '/budget',
          }
          break
        }
        // One purchase that goes straight past 100% is one alert, not two.
        if (!warn && !over && level === 'near') {
          warn = {
            // `:80` is part of the stored id, so it stays a literal whatever the threshold becomes.
            id: `budget:${key}:${month}:80`,
            kind: 'budget-warn',
            at: t.date,
            category: cat.name,
            title: `${cat.name} budget ${BUDGET_NEAR_PCT}% used`,
            body: `${fmt(Math.max(0, limit - running))} left of ${fmt(limit)}`,
            url: '/budget',
          }
        }
      }
      const pick = over ?? warn
      if (pick) out.push(pick)
    }
  }
  return out
}

/**
 * One toast for the budget alerts a pass has just found.
 *
 * A single pass can find several at once - an import, a sync from the other
 * device, a bill posting across two categories - and the phone shows one toast
 * at a time, so showing one per alert meant only the last was ever seen and the
 * rest were lost to it. They are said once, together:
 *
 *   one alert          its own title: "Food budget 80% used"
 *   two categories     "Food and Transport are near their limits"
 *                      ("are over budget" when both are; "need a look" when
 *                      one is near and one is over)
 *   three or more      "3 budgets need a look"
 *
 * Only alerts that have only just happened (`withinMs`), as before: an alert
 * found late, on a first sync or after a backup, is in the bell and is not
 * something to interrupt for.
 *
 * @param fresh  the entries a pass has just recorded
 * @param withinMs  how recent an alert has to be to count as news
 * @returns  the message, or null when there is nothing to say
 */
export function freshBudgetToast(fresh: FeedItem[] | null | undefined, now: Date, withinMs: number): string | null {
  const news = (fresh ?? []).filter(
    n => (n.kind === 'budget-warn' || n.kind === 'budget-over') && now.getTime() - Date.parse(n.at) < withinMs,
  )
  if (!news.length) return null
  if (news.length === 1) return news[0].title

  /* Per category, the worst of what it has: one that crossed 80% and then
     100% in the same pass is over, once. */
  /** category -> over */
  const byName = new Map<string, boolean>()
  for (const n of news) {
    const name = n.category ?? n.id
    byName.set(name, (byName.get(name) ?? false) || n.kind === 'budget-over')
  }
  if (byName.size === 1) {
    return (news.find(n => n.kind === 'budget-over') ?? news[0]).title
  }
  if (byName.size > 2 || news.some(n => !n.category)) return `${byName.size} budgets need a look`

  const names = [...byName.keys()].join(' and ')
  const overs = [...byName.values()].filter(Boolean).length
  return `${names} ${overs === 0 ? 'are near their limits' : overs === byName.size ? 'are over budget' : 'need a look'}`
}

/**
 * The pay a pass has just found, when it came in today: worth offering the
 * plan on the spot. Found later, on a first sync say, it waits in the bell.
 */
export function freshPayday(fresh: FeedItem[] | null | undefined, now: Date): FeedItem | null {
  return (fresh ?? []).find(n => n.kind === 'payday' && dayHeading(new Date(n.at), now) === 'Today') ?? null
}

/**
 * The heading a day's notifications sit under: Today, Yesterday, a weekday
 * for the last week, then a date.
 */
export function dayHeading(d: Date, now = new Date()) {
  const start = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime()
  const days = Math.round((start(now) - start(d)) / DAY_MS)
  if (days <= 0) return 'Today'
  if (days === 1) return 'Yesterday'
  if (days < 7) return d.toLocaleDateString('en-US', { weekday: 'long' })
  return d.toLocaleDateString('en-US', {
    month: 'short',
    day: 'numeric',
    ...(d.getFullYear() === now.getFullYear() ? {} : { year: 'numeric' }),
  })
}

/** Notifications in day groups, newest first, for the list. */
export function groupByDay<T extends { at: string }>(
  items: T[],
  now = new Date(),
): Array<{ heading: string; items: T[] }> {
  const groups: Array<{ heading: string; items: T[] }> = []
  const sorted = [...items].sort((a, b) => b.at.localeCompare(a.at))
  for (const item of sorted) {
    const heading = dayHeading(new Date(item.at), now)
    const last = groups[groups.length - 1]
    if (last && last.heading === heading) last.items.push(item)
    else groups.push({ heading, items: [item] })
  }
  return groups
}

/** "9:00 AM". */
export const timeOf = (iso: string) => new Date(iso).toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })
