import { allocateGoals } from '@/features/goals/lib/goals'
import { isSettled, outstanding } from '@/features/logging/lib/people'
import { amountSpots } from '@/features/logging/lib/quickParse/amounts'
import { untilWords } from '@/features/payday/lib/leftWords'
import { isBillRecurring, toMonthlyAmount } from '@/features/recurring/lib/recurring'
import { roundMoney } from '@/shared/lib/money/currency'
import { getBaseCurrency } from '@/shared/lib/money/money'

import { cuts } from '../answers/limits'
import { limitsNow, niceLimit, shortDay, spentIn, rangeOf, total, usualBalance, usualFor, usualMonths } from '../ledger'
import { money, plural } from '../words'

import type { Fact } from '../answer'
import type { Ledger } from '../ledger'
import type { Look } from './advice'

/**
 * The totals a question needs, worked out here.
 *
 * `what` and `value` are all that leaves the phone. `shown` is the same
 * figure as the answer's card draws it, and stays: it may name a goal, which
 * what is sent never does.
 */
export interface Sent {
  id: string
  what: string
  value: string
}
export interface Known extends Sent {
  shown: Fact
}

/** Categories worth naming. Past these it is small change. */
const TOP = 7
const GOALS = 3

const short = (v: number, than = 'left') => (v >= -0.5 ? `${money(Math.max(0, v))} ${than}` : `${money(-v)} short`)

export function factsFor(look: readonly Look[], said: string, ledger: Ledger): Known[] {
  const { left: l, now, recurring, goals, accounts, debts } = ledger
  const out: Known[] = []
  const add = (id: string, what: string, value: string, shown: Omit<Fact, 'id' | 'value'> & { value?: string }) =>
    out.push({ id, what, value, shown: { id, value, ...shown } })
  const wants = (...any: Look[]) => any.some(x => look.includes(x))
  const month = usualBalance(ledger)
  // With the account they live on left out, what is "left" is wrong, so nothing is said of it.
  const left = l?.hasSpending && !l.uncounted.some(u => u.pay) ? l : null
  const until = left ? untilWords(left.period, now) : ''

  if (wants('left') && left) {
    add('left', `Left to spend ${until}, after bills and cards`, short(left.left), {
      icon: 'bag',
      title: 'Left to spend',
      note: until,
      value: left.left < -0.5 ? `−${money(-left.left)}` : money(left.left),
      to: '/',
    })
    if (left.perDay > 0)
      add('day', `What that is a day, for ${plural(left.period.days, 'day')}`, money(left.perDay), {
        icon: 'calendar',
        title: 'A day',
        note: `For ${plural(left.period.days, 'day')}`,
      })
  }

  if (wants('income')) {
    if (month)
      add('income', 'Usually comes in, in a month', money(month.income), {
        icon: 'chart',
        title: 'Usually comes in',
        note: 'In a month',
        to: '/insights',
      })
    const coming = l?.coming ?? []
    if (coming.length)
      add(
        'coming',
        'Expected to come in, in the next 30 days',
        `${money(coming.reduce((s, c) => s + c.amount, 0))}, the first on ${shortDay(coming[0].date)}`,
        {
          icon: 'calendar',
          title: 'Coming in',
          note: 'Next 30 days',
          value: money(coming.reduce((s, c) => s + c.amount, 0)),
          to: '/recurring',
        },
      )
  }

  if (wants('spending', 'income') && month) {
    add('out', 'Usually goes out, in a month', money(month.out), {
      icon: 'receipt',
      title: 'Usually goes out',
      note: 'In a month',
      to: '/insights/expenses',
    })
    add('spare', 'Usually left over, in a month', short(month.spare, 'over'), {
      icon: 'target',
      title: 'Usually left over',
      note: 'In a month',
      value: month.spare < 0 ? `−${money(-month.spare)}` : money(month.spare),
    })
  }

  if (wants('spending', 'limits')) {
    const u = usualMonths(ledger)
    const limits = new Map(limitsNow(ledger).map(x => [x.category, x]))
    const can = new Map(cuts(ledger, u).map(c => [c.category, c]))
    const names = [...new Set([...u.by.keys(), ...limits.keys()])]
      .map(name => ({ name, usual: usualFor(u, name) }))
      .filter(c => c.usual >= 100 || limits.has(c.name))
      .sort((a, b) => b.usual - a.usual)
      .slice(0, TOP)
    const soFar = new Map<string, number>()
    for (const t of spentIn(ledger.transactions, rangeOf('this month', ledger))) {
      const name = t.category || 'Others'
      soFar.set(name, (soFar.get(name) ?? 0) + total([t]))
    }
    for (const { name, usual } of names) {
      const limit = limits.get(name)
      const cut = can.get(name)
      const spent = soFar.get(name) ?? 0
      const to = cut ? niceLimit(cut.usual - cut.gives) : 0
      // Told only "so far", it read what is spent as the limit, and a month already past the lower one as one to cut.
      // Not told what a cut frees, it picked the one that frees the least.
      const parts = [
        usual > 0 && `usually ${money(usual)} a month`,
        `${money(spent)} spent so far this month`,
        limit ? `limit ${money(limit.limit)}` : 'no limit set',
        cut &&
          `could go down to ${money(to)} a month${spent > to ? ' from next month' : ''}, ${money(usual - to)} less than usual, as in their lightest months`,
      ].filter(Boolean)
      add(`category:${name}`, name, parts.join(', '), {
        category: name,
        title: name,
        note: usual > 0 ? 'Usually, in a month' : 'This month',
        value: money(usual > 0 ? usual : spent),
        to: `/categories/${encodeURIComponent(name)}`,
      })
    }
  }

  if (wants('bills')) {
    const bills = recurring.filter(r => r.active !== false && isBillRecurring(r))
    const monthly = bills.reduce((s, r) => s + toMonthlyAmount(r.amount, r.frequency ?? 'monthly'), 0)
    if (monthly >= 1)
      add('bills', 'Regular bills, in a month', `${money(monthly)}, in ${plural(bills.length, 'bill')}`, {
        icon: 'receipt',
        title: 'Bills',
        note: 'In a month',
        value: money(monthly),
        to: '/recurring',
      })
    if (l?.bills.length)
      add('due', `Bills still due ${untilWords(l.period, now)}`, money(l.billsTotal), {
        icon: 'calendar',
        title: 'Still due',
        note: untilWords(l.period, now),
        to: '/recurring',
      })
  }

  if (wants('cards')) {
    const owing = (l?.cards ?? []).filter(c => c.owed > 0.5)
    const owed = owing.reduce((s, c) => s + Math.max(0, c.taken), 0)
    add('cards', 'Owed on credit cards, all together', owed >= 1 ? money(owed) : 'nothing', {
      icon: 'card',
      title: 'Owed on cards',
      note: owing.length > 1 ? `${plural(owing.length, 'card')}` : undefined,
      value: money(owed),
      to: '/accounts',
    })
    const first = owing.filter(c => c.toPay?.due).sort((a, b) => a.toPay!.due!.getTime() - b.toPay!.due!.getTime())[0]
    if (first && (first.account.currency ?? getBaseCurrency()) === getBaseCurrency())
      add('card-due', 'The card bill due first', `${money(first.toPay!.amount)}, on ${shortDay(first.toPay!.due!)}`, {
        icon: 'calendar',
        title: 'Card bill due first',
        note: shortDay(first.toPay!.due!),
        value: money(first.toPay!.amount),
        to: '/accounts',
      })
    if (month && month.spare > 0 && owed >= 1)
      add(
        'clear',
        // "From what is left over" was read as a time that paying the left over would shorten.
        'How long the cards take to clear when all of what is usually left over already goes to them, with no new charges and before interest',
        plural(Math.ceil(owed / month.spare), 'month'),
        { icon: 'target', title: 'To clear your cards', note: 'With what’s usually left over' },
      )
  }

  // Not what is saved, nor the target: where one account pays for a goal, they would say what is in it.
  if (wants('goals'))
    allocateGoals({ goals, accounts, base: getBaseCurrency() })
      .active.filter(g => g.remaining > 0.5)
      .slice(0, GOALS)
      .forEach((g, i) =>
        add(
          `goal:${i + 1}`,
          `goal ${i + 1}`,
          `${money(g.remaining)} to go${g.targetDate ? `, wanted by ${g.targetDate}` : ''}`,
          { icon: 'target', title: g.name, note: 'Still to go', value: money(g.remaining), to: '/goals' },
        ),
      )

  if (wants('debts')) {
    const open = debts.filter(d => !d.archivedAt && !isSettled(d))
    const sum = (mine: boolean) =>
      roundMoney(open.filter(d => (d.type === 'owed_to_me') === mine).reduce((s, d) => s + outstanding(d), 0))
    if (sum(false) >= 1)
      add('you-owe', 'Owed to other people', money(sum(false)), { icon: 'bag', title: 'You owe people', to: '/debts' })
    if (sum(true) >= 1)
      add('owed-you', 'Other people owe them', money(sum(true)), { icon: 'bag', title: 'You’re owed', to: '/debts' })
  }

  // ── The amounts in the question, tried out ──
  const asked = [...new Set(amountSpots(said).map(s => s.amount))].filter(a => a >= 1).slice(0, 2)
  asked.forEach((a, i) => {
    const n = i + 1
    if (left)
      add(`once:${n}`, `Left to spend ${until} if ${money(a)} goes out now`, short(left.left - a), {
        icon: 'bag',
        title: `After ${money(a)}`,
        note: `Left to spend ${until}`,
      })
    if (month)
      add(
        `monthly:${n}`,
        `Usually left over in a month if ${money(a)} more goes out every month`,
        short(month.spare - a, 'over'),
        {
          icon: 'calendar',
          title: `${money(a)} more a month`,
          note: 'Usually left over',
        },
      )
    if (month && month.spare > 0)
      add(
        `reach:${n}`,
        `Months to save ${money(a)} from what is usually left over`,
        plural(Math.ceil(a / month.spare), 'month'),
        {
          icon: 'target',
          title: `To save ${money(a)}`,
          note: 'With what’s usually left over',
        },
      )
  })
  return out
}
