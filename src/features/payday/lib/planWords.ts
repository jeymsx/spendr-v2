import { bucketOf } from '@/features/accounts/lib/accountMeta'
import { ACCENT, CATEGORY_FALLBACK, CAVEAT, MONEY_IN } from '@/shared/lib/tones'

import { startOfDay } from './days'
import { billsTitle, dayMoney, fewNames, moneyLine, plainMoney, shortDay } from './leftWords'

import type { CardToPay } from './cardNow'
import type { CardTaken, LeftToSpend, LineTaken } from './leftToSpend'
import type { CardChoice } from './paydayPlan'
import type { Account, Transaction } from '@/types'

/**
 * The plan for a payday, as the sheet says it: one row for the money there
 * is, one for each thing that comes off it, and what that leaves.
 */

export interface PlanRow {
  key: string
  kind: 'money' | 'bills' | 'card' | 'line' | 'savings' | 'floor' | 'left'
  title: string
  sub: string
  /** What it is, or what it takes: said without a sign, like a list of envelopes. */
  amount: number
  /** Whether pressing it does something. */
  opens: boolean
  card?: CardTaken
  line?: LineTaken
}

/** The colour of each kind, in its tile and in the bar. */
export const PLAN_TONE: Record<PlanRow['kind'], string> = {
  money: MONEY_IN,
  bills: 'var(--color-red-400)',
  card: CAVEAT,
  line: 'var(--color-violet-400)',
  savings: MONEY_IN,
  floor: CATEGORY_FALLBACK,
  left: ACCENT,
}

/**
 * "Half of the ₱7,600 bill". What was bought since that bill comes off as
 * well, so it is said beside it, and the first half shortens to fit a phone.
 */
export function planCardLine(c: CardTaken, choice: CardChoice | undefined): string {
  const { toPay, putOff } = c
  if (c.owed < 0) return 'Paid more than was due'
  if (!toPay) return 'Bought before your next payday'
  const money = (v: number) => plainMoney(v, c.account.currency)
  const paid = Math.max(0, toPay.amount - putOff)
  const bill = toPay.billed ? `${money(toPay.amount)} bill` : `${money(toPay.amount)} so far`
  const since = boughtSince(c)
  const and = `, ${money(since)} since`
  if (putOff > 0.005) {
    const none = paid <= 0.005
    const half = choice === 'half' && Math.abs(paid - putOff) < 0.02
    if (since) {
      if (none) return `${money(since)} bought since the bill`
      if (half) return `Half the bill${and}`
      return choice === 'min' ? `The minimum${and}` : `${money(paid)} of it${and}`
    }
    if (none) return 'Left for next payday'
    if (half) return `Half of the ${bill}`
    return choice === 'min' ? `The minimum of the ${bill}` : `${money(paid)} of the ${bill}`
  }
  if (since) return `${bill}${and}`
  if (!toPay.billed) return 'Not billed yet'
  return toPay.due ? `All of it, due ${shortDay(toPay.due)}` : 'All of it'
}

/** What was bought after the bill closed. Nothing while there is no bill apart from it: an open statement is all one thing. */
function boughtSince({ toPay, owed }: CardTaken): number {
  return toPay?.billed && owed - toPay.amount > 0.005 ? owed - toPay.amount : 0
}

/** Under Savings: where it goes, or how much of it has gone. */
export function planSavingsLine(l: LeftToSpend, home: string | null): string {
  const planned = l.answers.savings
  if (planned <= 0.005) return 'Nothing set aside'
  if (l.saved > 0.005)
    return l.savings > 0.005
      ? `${plainMoney(l.saved)} of ${plainMoney(planned)} moved`
      : `All ${plainMoney(planned)} moved`
  return home ? `To ${home}` : 'To move before payday'
}

function lineLine(x: LineTaken): string {
  if (x.left <= 0.005) return `All ${plainMoney(x.amount)} spent`
  if (x.left < x.amount - 0.005) return `${plainMoney(x.amount - x.left)} of ${plainMoney(x.amount)} spent`
  return 'Added by you'
}

/** Under the first row: what came in, unless some of it is kept out. */
function planMoneyLine(l: LeftToSpend, now: Date): string {
  return l.keep > 0 ? `${plainMoney(l.keep)} kept out of it` : moneyLine(l, now)
}

/**
 * The rows, in order. The first less all the others is the last.
 *
 * @param home  the savings account money usually goes to
 */
export function planRows(l: LeftToSpend, home: string | null = null, now: Date = new Date()): PlanRow[] {
  const rows: PlanRow[] = [
    {
      key: 'money',
      kind: 'money',
      title: 'Money to plan',
      sub: planMoneyLine(l, now),
      amount: l.money - l.keep,
      opens: true,
    },
  ]
  if (l.bills.length)
    rows.push({
      key: 'bills',
      kind: 'bills',
      title: billsTitle(l.period, now),
      sub: fewNames(l.bills.map(b => b.name)),
      amount: l.billsTotal,
      opens: true,
    })
  for (const c of l.cards)
    rows.push({
      key: `card:${c.key}`,
      kind: 'card',
      title: c.account.name,
      sub: planCardLine(c, l.answers.cards[c.key]?.choice),
      amount: c.taken,
      opens: !!c.toPay,
      card: c,
    })
  for (const x of l.lines)
    rows.push({
      key: `line:${x.id}`,
      kind: 'line',
      title: x.name,
      sub: lineLine(x),
      amount: x.left,
      opens: true,
      line: x,
    })
  rows.push({
    key: 'savings',
    kind: 'savings',
    title: 'Savings',
    sub: planSavingsLine(l, home),
    amount: l.savings,
    opens: true,
  })
  if (l.floor > 0)
    rows.push({
      key: 'floor',
      kind: 'floor',
      title: 'Your floor',
      sub: 'Set in Forecast settings',
      amount: l.floor,
      opens: false,
    })
  rows.push({
    key: 'left',
    kind: 'left',
    title: 'Left to spend',
    sub: 'The rest, cash and cards together',
    amount: l.left,
    opens: false,
  })
  return rows
}

/** Under the figure at the top of the sheet. */
export function planLead(l: LeftToSpend): string {
  if (l.left < -0.005) return 'More is due than you have'
  if (l.left <= 0.005) return 'All of it is spoken for'
  if (l.period.kind === 'window') return 'Press the date to set your next payday'
  if (l.period.days === 1) return 'For today, after everything below'
  return `About ${dayMoney(l.perDay)} a day, after everything below`
}

/** What the sheet for one card says over its choices. */
export function cardQuestion(toPay: CardToPay, currency: string | null | undefined, now: Date = new Date()): string {
  const amount = plainMoney(toPay.amount, currency ?? undefined)
  const due = toPay.due ? `, ${toPay.due < startOfDay(now) ? 'and was due' : 'due'} ${shortDay(toPay.due)}` : ''
  return toPay.billed
    ? `The bill is ${amount}${due}. What comes out of this salary?`
    : `There is ${amount} on it so far, not billed yet. What comes out of this salary?`
}

/** Under them, when more was bought since the bill: why the plan's line says more than what is picked here. */
export function cardSince(c: CardTaken): string | null {
  const since = boughtSince(c)
  return since ? `The ${plainMoney(since, c.account.currency)} bought since that bill comes off too.` : null
}

/** The savings account money usually goes to: the last one it was moved to, or the only one there is. */
export function savingsHome(accounts: readonly Account[], transactions: readonly Transaction[]): string | null {
  const savings = accounts.filter(a => bucketOf(a) === 'savings')
  if (savings.length <= 1) return savings[0]?.name ?? null
  const names = new Set(savings.map(a => a.name))
  let last: Transaction | null = null
  for (const t of transactions)
    if (t.type === 'transfer' && t.toAccount && names.has(t.toAccount) && (!last || t.date > last.date)) last = t
  return last?.toAccount ?? null
}
