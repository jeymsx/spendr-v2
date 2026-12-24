import { dayName } from '@/shared/lib/dayWords'
import { formatWhole } from '@/shared/lib/money/currency'
import { fmt, getBaseCurrency } from '@/shared/lib/money/money'

import { daysBetween, startOfDay } from './days'
import { SHORT_WINDOW_DAYS } from './payPeriod'

import type { CardTaken, LeftToSpend } from './leftToSpend'
import type { Landed, PayPeriod } from './payPeriod'

/**
 * Left to spend, as every screen says it: Home, Insights, the Forecast page
 * and the sheet that adds it up, on the phone and on a computer.
 */

const isWhole = (v: number): boolean => Math.abs(v - Math.round(v)) < 0.005

/** "₱7,500", or "₱7,500.40" when there are centavos to say. */
export const plainMoney = (v: number, currency?: string): string =>
  isWhole(v) ? formatWhole(v, currency ?? getBaseCurrency()) : fmt(v, currency)

/**
 * How a set of figures is written: all without centavos, or all with, so a
 * column of them lines up and adds up as it is read.
 */
export function figuresFor(values: readonly number[]): (v: number) => string {
  return values.every(isWhole) ? v => formatWhole(v, getBaseCurrency()) : v => fmt(v)
}

/** A day's worth: whole from ten up, where centavos are noise. Rounded down, so it never says more than there is. */
export const dayMoney = (v: number): string => (v >= 10 ? formatWhole(Math.floor(v), getBaseCurrency()) : fmt(v))

/** "Dec 30", "tomorrow": inside a sentence. */
function dayWord(d: Date, now: Date): string {
  const w = dayName(d, now)
  return w === 'Today' || w === 'Tomorrow' ? w.toLowerCase() : w
}

/** How far it runs, inside a sentence: "until Dec 30", "until your pay comes in", "for the next 2 weeks". */
export function untilWords(p: PayPeriod, now: Date = new Date()): string {
  if (p.kind === 'waiting') return 'until your pay comes in'
  if (p.kind === 'window') return p.days === SHORT_WINDOW_DAYS ? 'for the next 7 days' : 'for the next 2 weeks'
  return `until ${dayWord(p.until, now)}`
}

/** The same beside the heading: "Until Dec 30", "Next 2 weeks". */
export function periodWords(p: PayPeriod, now: Date = new Date()): string {
  if (p.kind === 'window') return p.days === SHORT_WINDOW_DAYS ? 'Next 7 days' : 'Next 2 weeks'
  const w = untilWords(p, now)
  return w.charAt(0).toUpperCase() + w.slice(1)
}

export interface LeftWords {
  /** Never negative: `label` says which side of nothing it is on. */
  value: number
  label: 'left' | 'short'
  /** Under it: what that is a day, or what is going on instead. */
  line: string
  /** Whether the line is a sentence of its own, not "₱625 a day". */
  sentence: boolean
  /** Short for real, so worth amber. */
  short: boolean
}

/**
 * The figure and the line under it.
 *
 * Below zero it says how much is missing and what that means, and stops: the
 * person did not ask to be told off, and what to do about it is one tap in.
 */
export function leftWords(l: LeftToSpend): LeftWords {
  const short = l.left < -0.005
  const said = (line: string): LeftWords => ({
    value: Math.abs(l.left),
    label: short ? 'short' : 'left',
    line,
    sentence: true,
    short,
  })
  const [out] = l.uncounted
  /* The one thing worth knowing first: the account they live on is not in it.
     Not in amber, because it is not a warning until that is settled. */
  if (out && l.left <= 0.005) return { ...said(`${out.account.name} is not counted yet`), short: false }
  if (!l.hasSpending) return said('No account to spend from yet')
  if (short) return said('More is due than you have')
  if (l.left <= 0.005) return said(l.money > 0.005 ? 'All of it is spoken for' : 'Nothing to spend from right now')
  if (l.period.days === 1) return said('For today')
  return { ...said(`${dayMoney(l.perDay)} a day`), sentence: false }
}

/** The figure's line with how far it runs, on one line: "₱625 a day until Dec 30", "Short until Dec 30". */
export function leftNote(l: LeftToSpend, now: Date = new Date()): string {
  const w = leftWords(l)
  const until = untilWords(l.period, now)
  if (w.short) return `Short ${until}`
  if (!w.sentence) return `${w.line} ${until}`
  return l.left > 0.005 && l.period.days === 1 ? periodWords(l.period, now) : w.line
}

/** How long after pay lands planning it is still offered on its own. */
const FRESH_DAYS = 3

/**
 * Pay that has just come in and has no plan yet, or null: when the app
 * offers one without being asked, on Home and once in the bell.
 *
 * Only pay with a next one to run to. Somebody paid by the job or by the day
 * can plan from the card whenever they like; asked after every one, they
 * would be asked all the time.
 */
export function freshPay(l: LeftToSpend, now: Date = new Date()): Landed | null {
  const { landed, planned, kind } = l.period
  if (!landed || planned || kind !== 'payday') return null
  // First the account it landed in has to be counted, which Home says.
  if (l.uncounted.some(u => u.pay)) return null
  return daysBetween(landed.date, now) <= FRESH_DAYS ? landed : null
}

/** One line of the sum. */
export interface LeftRow {
  key: string
  kind: 'money' | 'keep' | 'bills' | 'card' | 'line' | 'savings' | 'floor'
  title: string
  sub: string
  /** Signed: what it adds to the number, or takes off it. */
  amount: number
  card?: CardTaken
  id?: string
}

const DAY = new Intl.DateTimeFormat('en-PH', { month: 'short', day: 'numeric' })
export const shortDay = (d: Date): string => DAY.format(d)

/** "Power and Water", "Power, Water and 2 more": two at most, so they fit on a line. */
export function fewNames(names: readonly string[]): string {
  if (names.length <= 1) return names[0] ?? ''
  if (names.length === 2) return `${names[0]} and ${names[1]}`
  return `${names[0]}, ${names[1]} and ${names.length - 2} more`
}

/** What a card's line says under its name. */
export function cardLine(c: CardTaken, now: Date = new Date()): string {
  const cur = c.account.currency
  if (c.owed < 0) return 'Paid more than was due'
  if (c.putOff > 0) return `${plainMoney(c.putOff, cur)} left for next payday`
  if (!c.toPay) return 'Bought before your next payday'
  if (!c.toPay.billed) return 'Not billed yet, already counted'
  const { due } = c.toPay
  if (!due) return 'Already counted'
  const late = due < startOfDay(now)
  return `Already counted, ${late ? 'was due' : 'due'} ${shortDay(due)}`
}

/** "₱24,000 came in Dec 15", or the accounts it is in. */
export function moneyLine(l: LeftToSpend, now: Date = new Date()): string {
  const { landed } = l.period
  // Pay that went to an account that is not in it would not explain this figure.
  if (!landed || l.uncounted.some(u => u.pay)) return 'Cash, wallets and banks you spend from'
  const day = dayName(landed.date, now)
  return `${plainMoney(landed.amount)} came in ${day === 'Today' ? 'today' : day}`
}

/**
 * The sum, line by line, in the order it is worked out. The amounts add up to
 * `left` to the centavo; a line of nothing is not in it.
 */
export function leftRows(l: LeftToSpend, now: Date = new Date()): LeftRow[] {
  const rows: LeftRow[] = [
    { key: 'money', kind: 'money', title: 'In your spending accounts', sub: moneyLine(l, now), amount: l.money },
  ]
  if (l.keep > 0)
    rows.push({
      key: 'keep',
      kind: 'keep',
      title: 'Kept out of it',
      sub: 'Yours, but not for spending',
      amount: -l.keep,
    })
  if (l.bills.length)
    rows.push({
      key: 'bills',
      kind: 'bills',
      title: billsTitle(l.period, now),
      sub: fewNames(l.bills.map(b => b.name)),
      amount: -l.billsTotal,
    })
  for (const c of l.cards)
    if (Math.abs(c.taken) > 0.005)
      rows.push({
        key: `card:${c.key}`,
        kind: 'card',
        title: c.owed < 0 ? `${c.account.name} owes you` : `On ${c.account.name}`,
        sub: cardLine(c, now),
        amount: -c.taken,
        card: c,
      })
  for (const x of l.lines)
    if (x.left > 0)
      rows.push({
        key: `line:${x.id}`,
        kind: 'line',
        title: x.name,
        sub:
          x.left < x.amount - 0.005 ? `${plainMoney(x.amount - x.left)} of ${plainMoney(x.amount)} spent` : 'Set aside',
        amount: -x.left,
        id: x.id,
      })
  if (l.savings > 0)
    rows.push({
      key: 'savings',
      kind: 'savings',
      title: 'Savings',
      sub: l.saved > 0 ? `${plainMoney(l.saved)} moved, this is still to go` : 'Still to be moved',
      amount: -l.savings,
    })
  if (l.floor > 0)
    rows.push({ key: 'floor', kind: 'floor', title: 'Your floor', sub: 'Set in Forecast settings', amount: -l.floor })
  return rows
}

/** "Bills until Dec 30"; with nothing to run to, "Bills for the next 2 weeks". */
export function billsTitle(p: PayPeriod, now: Date = new Date()): string {
  return p.kind === 'waiting' ? 'Bills due' : `Bills ${untilWords(p, now)}`
}
