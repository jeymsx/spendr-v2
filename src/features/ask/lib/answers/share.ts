import { allocateGoals } from '@/features/goals/lib/goals'
import { daysBetween } from '@/features/payday/lib/days'
import { isBillRecurring, toMonthlyAmount } from '@/features/recurring/lib/recurring'
import { roundMoney } from '@/shared/lib/money/currency'
import { getBaseCurrency } from '@/shared/lib/money/money'

import { median, usualMonths } from '../ledger'
import { bold, money } from '../words'

import type { Answer, Fact } from '../answer'
import type { Intent } from '../intent'
import type { Ledger } from '../ledger'

/**
 * What to do with money before it is here.
 *
 * ── The order ──
 *
 *   what is due already and there is no money for
 *   bills until the pay after it
 *   card bills left for later
 *   ordinary days until then, at what they usually cost
 *   and of the rest, most to what they are saving for and some to enjoy
 *
 * Each takes what it needs before the next gets any, so money that does not
 * go round runs out on the ordinary days and never on the rent. It is a
 * suggestion and writes nothing: the money is not here.
 */

const MONTH = 365 / 12
/** Without a payday to count to. */
const STRETCH = 30
/** Of what is over. All of it to savings is a plan nobody keeps. */
const TO_KEEP = 0.8
/** Fewer full months than this do not say what is usual. */
const ENOUGH = 2

export interface Share {
  id: 'due' | 'bills' | 'cards' | 'days' | 'save' | 'enjoy'
  amount: number
}

export interface Sharing {
  total: number
  shares: Share[]
  /** Days it has to last. */
  days: number
  /** Still missing from what those days need. */
  short: number
  /** Over, once they are paid for. */
  over: number
  /** Whether there are months enough to know an ordinary day. */
  knowsDays: boolean
}

export function shareOut(total: number, ledger: Ledger, days: number): Sharing {
  const { recurring } = ledger
  // What is short is not known while the account they live on is left out of it.
  const l = ledger.left?.uncounted.some(u => u.pay) ? null : ledger.left
  const bills = recurring.filter(r => r.active !== false && isBillRecurring(r))
  const billed = new Set(bills.map(r => r.category).filter(Boolean))
  const u = usualMonths(ledger)
  const knowsDays = u.months.length >= ENOUGH
  // A category with a bill in it is counted as the bill.
  const everyday = median(
    u.months.map((_, i) => [...u.by].reduce((s, [name, row]) => s + (billed.has(name) ? 0 : row[i]), 0)),
  )
  const needs: Share[] = [
    { id: 'due', amount: Math.max(0, -(l?.left ?? 0)) },
    {
      id: 'bills',
      amount: (bills.reduce((s, r) => s + toMonthlyAmount(r.amount, r.frequency ?? 'monthly'), 0) * days) / MONTH,
    },
    { id: 'cards', amount: (ledger.left?.cards ?? []).reduce((s, c) => s + c.putOff, 0) },
    { id: 'days', amount: knowsDays ? (everyday * days) / MONTH : 0 },
  ]
  let rest = total
  let short = 0
  const shares: Share[] = []
  for (const { id, amount } of needs) {
    const need = Math.round(amount)
    if (need < 1) continue
    const given = Math.min(rest, need)
    short += need - given
    rest = roundMoney(rest - given)
    if (given >= 1) shares.push({ id, amount: given })
  }
  const over = rest
  if (over >= 1) {
    const save = over < 500 ? over : Math.floor((over * TO_KEEP) / 100) * 100
    shares.push({ id: 'save', amount: save })
    if (over - save >= 1) shares.push({ id: 'enjoy', amount: roundMoney(over - save) })
  }
  return { total, shares, days, short, over, knowsDays }
}

/** From one pay to the next, when both are known. */
function stretch({ left: l }: Ledger): number {
  if (l?.period.kind !== 'payday' || !l.period.landed) return STRETCH
  return Math.min(31, Math.max(7, daysBetween(l.period.landed.date, l.period.until)))
}

export function share({ amount }: Extract<Intent, { do: 'share' }>, ledger: Ledger): Answer {
  const { left: l, goals, accounts } = ledger
  const planned = amount == null ? (l?.coming ?? []) : []
  const total = amount ?? roundMoney(planned.reduce((s, p) => s + p.amount, 0))
  if (!(total > 0))
    return {
      say: 'I don’t see any money coming in. Tell me how much, or add your salary to Recurring and I can plan around it.',
      card: {
        kind: 'offers',
        offers: [
          {
            id: 'pay',
            icon: 'calendar',
            title: 'Add your salary',
            note: 'So I know when it lands',
            label: 'Add',
            action: { do: 'open', to: '/recurring/new' },
          },
        ],
      },
    }

  const apart = l?.uncounted.find(u => u.pay)?.account.name
  const s = shareOut(total, ledger, amount == null ? STRETCH : stretch(ledger))
  const goal = allocateGoals({ goals, accounts, base: getBaseCurrency() }).active.find(g => g.remaining > 0.5)
  const words: Record<Share['id'], Omit<Fact, 'id' | 'value'>> = {
    due: { icon: 'receipt', title: 'Already due', note: 'More than you have for it now', to: '/recurring' },
    bills: { icon: 'calendar', title: 'Bills', note: `For ${s.days} days`, to: '/recurring' },
    cards: { icon: 'card', title: 'Cards', note: 'What you left for later', to: '/accounts' },
    days: { icon: 'bag', title: 'Everyday', note: `What ${s.days} days usually cost you`, to: '/budget' },
    save: goal
      ? { icon: 'target', title: goal.name, note: `${money(goal.remaining)} to go`, to: '/goals' }
      : { icon: 'target', title: 'Savings', note: 'Move it the day it lands', to: '/goals' },
    enjoy: { icon: 'gift', title: 'Yours to enjoy', note: 'Spend it on anything' },
  }
  const from = amount == null ? `You have ${bold(total)} planned in the next ${STRETCH} days. ` : ''
  const all = from ? 'That' : bold(total)
  const days = s.shares.find(x => x.id === 'days')
  return {
    say:
      s.short >= 1
        ? `${from}${all} won’t cover everything. It’s ${bold(s.short)} short${days ? `, so keep to about ${bold(days.amount / s.days)} a day` : ', so pay what’s due first'}.`
        : `${from}${all} covers what you need for ${s.days} days, with ${bold(s.over)} over. Here’s how I’d split it.`,
    card: {
      kind: 'facts',
      facts: s.shares.map(x => ({ id: x.id, ...words[x.id], value: money(x.amount) })),
    },
    after: `${s.knowsDays ? '' : 'I don’t know your everyday spending yet, so set some aside for that too. '}${
      apart ? `${apart} counts as savings, so I can’t see if you’re already short on something due. ` : ''
    }This is only a plan. Nothing is logged until it lands.`,
    next: ['What bills are due?', 'Can I save more?'],
    glad: s.short < 1,
  }
}
