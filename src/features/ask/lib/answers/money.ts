import { isSettled, outstanding } from '@/features/logging/lib/people'
import { dayMoney, leftWords, untilWords } from '@/features/payday/lib/leftWords'
import { spendByCategory } from '@/features/tags/lib/tags'
import { coolDaysFor } from '@/features/wishlist/lib/wishes'
import { onDay } from '@/shared/lib/dayWords'
import { roundMoney } from '@/shared/lib/money/currency'
import { txBase } from '@/shared/lib/money/fxContext'
import { isoToDateInput } from '@/shared/lib/txDate'

import { median, rangeOf, shortDay, spentIn, total, usualMonths } from '../ledger'
import { bold, listed, money, plural, priceOf, sentence } from '../words'

import type { Answer, Fact, Offer } from '../answer'
import type { About, Intent, Period } from '../intent'
import type { Ledger, Range } from '../ledger'
import type { Transaction } from '@/types'

/** Answers about money as it stands: what is left, what went where, what is owed. */

/** Said when there is no account to spend from, so nothing can be left. */
const NO_ACCOUNTS: Answer = {
  say: 'I need an account you spend from before I can tell. Add one, with what’s in it now.',
  card: {
    kind: 'offers',
    offers: [
      {
        id: 'account',
        icon: 'card',
        title: 'Add an account',
        note: 'Cash, a bank or an e-wallet',
        label: 'Add',
        action: { do: 'open', to: '/accounts/new' },
      },
    ],
  },
}

/**
 * Said in place of a no, when the account somebody lives on is not in the
 * figure. "All of it is spoken for" would be wrong, and so would a guess at
 * what the account is for: that is one tap, and theirs to give.
 */
export function notCounted(l: NonNullable<Ledger['left']>): Answer | null {
  const pays = l.uncounted.filter(u => u.pay)
  const out = pays.length > 0 ? pays : l.left <= 0.005 ? l.uncounted : []
  const offers = out.flatMap(({ account, pay }): Offer[] =>
    account.id == null
      ? []
      : [
          {
            id: `count-${account.id}`,
            icon: 'card',
            title: `Count ${account.name}`,
            note: pay ? 'Your pay lands there' : 'You spend from it',
            label: 'Count',
            action: { do: 'count', id: account.id, name: account.name },
            done: { title: `${account.name} is counted`, note: 'Now ask me again' },
          },
        ],
  )
  if (offers.length === 0) return null
  const [first] = out
  return {
    say:
      offers.length > 1
        ? 'I can’t tell yet. You live on accounts that count as savings, so they’re not in what you have left.'
        : `I can’t tell yet. ${first.account.name} counts as savings, so it’s not in what you have left.`,
    card: { kind: 'offers', offers },
  }
}

export function left({ left: l, now }: Ledger): Answer {
  const missing = l && l.left <= 0.005 ? notCounted(l) : null
  if (missing) return missing
  if (!l || !l.hasSpending) return NO_ACCOUNTS
  const w = leftWords(l)
  const until = untilWords(l.period, now)
  if (w.short)
    return {
      say: `Nothing extra right now. You’re short by ${bold(w.value)} ${until}, once what’s due is paid.`,
      card: { kind: 'facts', facts: takenFrom(l) },
      next: ['What bills are due?', 'Where did my money go?'],
    }
  if (w.sentence)
    return {
      say:
        l.left > 0.5
          ? `You have ${bold(l.left)} left, and it’s for today.`
          : `Nothing extra ${until}. All of it is spoken for.`,
      card: { kind: 'facts', facts: takenFrom(l) },
      next: ['What bills are due?', 'Where did my money go?'],
    }
  return {
    say: `About **${dayMoney(l.perDay)}** today. You have ${bold(l.left)} left ${until}, after bills and cards.`,
    next: ['Where did my money go?', 'Can I save more?'],
    glad: true,
  }
}

function takenFrom(l: NonNullable<Ledger['left']>): Fact[] {
  const cards = l.cards.reduce((s, c) => s + Math.max(0, c.taken), 0)
  const facts: Fact[] = [
    { id: 'money', icon: 'bag', title: 'In your accounts', value: money(l.money), to: '/accounts' },
  ]
  if (l.billsTotal > 0.5)
    facts.push({ id: 'bills', icon: 'receipt', title: 'Bills', value: `−${money(l.billsTotal)}`, to: '/recurring' })
  if (cards > 0.5) facts.push({ id: 'cards', icon: 'card', title: 'Cards', value: `−${money(cards)}`, to: '/accounts' })
  return facts
}

/** What an ordinary day costs, from the last full months. */
function usualDay(ledger: Ledger): number {
  const u = usualMonths(ledger)
  const months = u.months.map((_, i) => [...u.by.values()].reduce((s, row) => s + row[i], 0))
  return median(months) / 30.4
}

export function buy(intent: Extract<Intent, { do: 'buy' }>, ledger: Ledger): Answer {
  const { left: l, now } = ledger
  const { what, amount } = intent
  const name = what || 'This'
  if (amount == null || !(amount > 0)) return { say: priceOf(what) }
  if (!l) return NO_ACCOUNTS
  const missing = l.left - amount < -0.5 ? notCounted(l) : null
  if (missing) return missing
  if (!l.hasSpending) return NO_ACCOUNTS

  const until = untilWords(l.period, now)
  const payday = l.period.kind === 'payday' ? l.period.until : null
  const wait: Offer = {
    id: 'wish',
    icon: 'gift',
    title: 'Put it on your wishlist',
    note: `Wait ${plural(coolDaysFor(amount), 'day')}, then decide`,
    label: 'Add',
    action: { do: 'wish', name, price: amount, days: coolDaysFor(amount) },
    done: { title: 'On your wishlist', note: `I’ll ask again in ${plural(coolDaysFor(amount), 'day')}` },
  }
  const save: Offer = {
    id: 'goal',
    icon: 'target',
    title: 'Save up for it',
    note: 'A goal you fill little by little',
    label: 'Start',
    action: { do: 'goal', name, target: amount, by: null },
    done: { title: 'Goal started', note: `${money(amount)} for ${name.toLowerCase()}` },
  }
  const log: Offer = {
    id: 'log',
    icon: 'receipt',
    title: 'Buy it now',
    note: 'Fills in the expense for you',
    label: 'Log',
    action: { do: 'form', what, amount },
  }

  if (intent.when === 'payday') {
    if (!payday)
      return {
        say: 'I don’t know when you’re paid next. Add your salary to Recurring and I can plan around it.',
        card: {
          kind: 'offers',
          offers: [
            wait,
            {
              id: 'pay',
              icon: 'calendar',
              title: 'Add your payday',
              note: 'So I know how far money has to go',
              label: 'Add',
              action: { do: 'open', to: '/recurring/new' },
            },
          ],
        },
      }
    const days = Math.max(
      1,
      Math.round(
        (payday.getTime() - new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime()) / 86_400_000,
      ),
    )
    return {
      say: `That works better. Waiting keeps your ${bold(l.left)} whole ${until}, and it can come out of your next pay.`,
      card: {
        kind: 'offers',
        offers: [
          {
            ...wait,
            note: `I’ll ask again on ${shortDay(payday)}`,
            action: { do: 'wish', name, price: amount, days },
            done: { title: 'On your wishlist', note: `I’ll ask again on ${shortDay(payday)}` },
          },
          save,
        ],
      },
    }
  }

  const after = roundMoney(l.left - amount)
  if (l.left <= 0.5)
    return {
      say: `Not yet. Everything you have is already spoken for ${until}.`,
      card: { kind: 'offers', offers: [wait, save] },
    }
  if (after < -0.5)
    return {
      say: `Not ${payday ? `before ${shortDay(payday)}` : 'right now'}. You have ${bold(l.left)} left, so it’s ${bold(-after)} too much.`,
      card: { kind: 'offers', offers: [wait, save] },
      next: payday ? ['What if I wait until payday?'] : undefined,
    }
  const perDay = after / l.period.days
  const usual = usualDay(ledger)
  const tight = usual > 0 && perDay < usual * 0.6
  const each = `**${dayMoney(perDay)}** a day`
  return {
    say: tight
      ? `You can, but it would be tight. It leaves ${bold(after)} ${until}, about ${each}, and you usually spend ${bold(usual)}.`
      : `Yes, and it leaves ${bold(after)} ${until}. That’s ${each}, down from ${dayMoney(l.perDay)}.`,
    card: { kind: 'offers', offers: tight ? [wait, save, log] : [wait, log] },
    next: tight && payday ? ['What if I wait until payday?'] : undefined,
    glad: !tight,
  }
}

// ── Where it went ───────────────────────────────────────────────────────────

/** What the same stretch usually comes to, when there are months to compare with. */
function usualStretch(ledger: Ledger, period: Period): { of: (category: string) => number; all: number } | null {
  if (period !== 'this month' && period !== 'last month') return null
  const u = usualMonths(ledger, period === 'this month' ? ledger.now.getDate() : 31)
  // Last month is one of the months it would be compared with, so it is left out.
  const skip = period === 'last month' ? 1 : 0
  if (u.months.length - skip < 2) return null
  const rest = (row: number[]) => median(row.slice(skip))
  return {
    of: c => rest(u.by.get(c) ?? []),
    all: rest(u.months.map((_, i) => [...u.by.values()].reduce((s, row) => s + row[i], 0))),
  }
}

export function where(period: Period, ledger: Ledger): Answer {
  const range = rangeOf(period, ledger)
  const rows = spentIn(ledger.transactions, range)
  const sum = total(rows)
  if (!(sum > 0)) return { say: `Nothing went out ${range.words}, as far as I can see.` }
  const by = spendByCategory(rows).filter(c => c.spent > 0.5)
  const usual = usualStretch(ledger, period)
  const more = usual ? sum - usual.all : 0
  const top = by[0]

  let say = `${bold(sum)} ${range.words}. `
  if (usual && more > usual.all * 0.1) {
    const grew = by.map(c => ({ ...c, up: c.spent - usual.of(c.category) })).sort((a, b) => b.up - a.up)[0]
    say = `${bold(sum)} ${range.words}, ${bold(more)} more than usual${period === 'this month' ? ' by now' : ''}. Most of that is ${grew.category}.`
  } else if (usual && more < -usual.all * 0.1) {
    say += `That’s ${bold(-more)} less than usual${period === 'this month' ? ' by now' : ''}, and ${top.category} took the most.`
  } else {
    say +=
      by.length > 1
        ? `Most of it went to ${listed(by.slice(0, 2).map(c => c.category))}.`
        : `All of it went to ${top.category}.`
  }
  return {
    say,
    card: {
      kind: 'facts',
      facts: by.slice(0, 4).map(c => {
        const up = usual ? c.spent - usual.of(c.category) : 0
        return {
          id: c.category,
          category: c.category,
          title: c.category,
          note:
            usual && Math.abs(up) >= Math.max(100, usual.of(c.category) * 0.1)
              ? `${money(Math.abs(up))} ${up > 0 ? 'more' : 'less'} than usual`
              : `${Math.max(1, Math.round((c.spent / sum) * 100))}% of it`,
          value: money(c.spent),
          to: `/categories/${encodeURIComponent(c.category)}`,
        }
      }),
      more: { label: 'See spending', to: '/insights/expenses' },
    },
    next: ['Is my budget realistic?', 'Can I save more?'],
  }
}

const matches = (t: Transaction, about: About): boolean => {
  if (about.category) return t.category === about.category
  if (about.tag) return !!t.tags?.includes(about.tag)
  if (about.words)
    return String(t.description ?? '')
      .toLowerCase()
      .includes(about.words.toLowerCase())
  return true
}

export function spent({ about, period }: Extract<Intent, { do: 'spent' }>, ledger: Ledger): Answer {
  // What a trip cost is all of it, unless a stretch was named.
  const range: Range | null = period || !about.tag ? rangeOf(period ?? 'this month', ledger) : null
  const name = about.category ?? (about.tag ? `#${about.tag}` : about.words ? `“${about.words}”` : null)
  if (!name && period) return where(period, ledger)
  const rows = spentIn(ledger.transactions, range).filter(t => matches(t, about))
  const on = name ? ` on ${name}` : ''
  const when = range ? ` ${range.words}` : ''
  if (!rows.length)
    return {
      say: `Nothing${on}${when}.`,
      next: period === 'last month' ? undefined : [`How much did I spend${on} last month?`],
    }

  const sum = total(rows)
  const bought = rows.filter(t => t.amount > 0)
  const to = about.category
    ? `/categories/${encodeURIComponent(about.category)}`
    : about.tag
      ? `/tags/${encodeURIComponent(about.tag)}`
      : null
  const dearest = [...bought].sort((a, b) => txBase(b) - txBase(a)).slice(0, 3)
  return {
    say: `${bold(sum)}${on}${when}, over ${plural(bought.length, 'entry', 'entries')}.`,
    card:
      dearest.length > 1
        ? {
            kind: 'facts',
            facts: dearest.map(t => ({
              id: String(t.txId ?? t.id),
              category: t.category ?? undefined,
              title: t.description || t.category || 'Expense',
              note: shortDay(new Date(`${isoToDateInput(t.date)}T12:00:00`)),
              value: money(txBase(t)),
            })),
            more: to ? { label: 'See all', to } : undefined,
          }
        : undefined,
  }
}

// ── What is owed, and what there is ─────────────────────────────────────────

export function bills({ left: l, now }: Ledger): Answer {
  if (!l?.bills.length)
    return {
      say: l ? `No bills ${untilWords(l.period, now)}.` : 'No bills coming up.',
      card: {
        kind: 'facts',
        facts: [
          {
            id: 'recurring',
            icon: 'calendar',
            title: 'Recurring',
            note: 'Your bills and what’s next',
            to: '/recurring',
          },
        ],
      },
      glad: true,
    }
  const late = l.bills.filter(b => b.overdue)
  return {
    say: `${bold(l.billsTotal)} ${untilWords(l.period, now)}, in ${plural(l.bills.length, 'bill')}.${late.length ? ` ${sentence(plural(late.length, 'is', 'are'))} overdue.` : ''}`,
    card: {
      kind: 'facts',
      facts: l.bills.slice(0, 5).map(b => ({
        id: b.key,
        category: b.category ?? undefined,
        icon: 'receipt',
        title: b.name,
        note: b.overdue ? 'Overdue' : `Due ${onDay(b.date, now).replace(/^on /, '')}`,
        value: money(b.amount),
        to: b.to ?? undefined,
      })),
      more: { label: 'See Recurring', to: '/recurring' },
    },
  }
}

export function cards({ left: l, now }: Ledger): Answer {
  const owing = (l?.cards ?? []).filter(c => c.owed > 0.5)
  if (!owing.length) return { say: 'Nothing. Your cards are clear.', glad: true }
  const next = owing.filter(c => c.toPay?.due).sort((a, b) => a.toPay!.due!.getTime() - b.toPay!.due!.getTime())[0]
  return {
    say:
      owing.length === 1
        ? `${bold(owing[0].owed, owing[0].account.currency)} on ${owing[0].account.name}.`
        : `You owe on ${plural(owing.length, 'card')}.${next ? ` ${next.account.name} is due first, ${onDay(next.toPay!.due!, now)}.` : ''}`,
    card: {
      kind: 'facts',
      facts: owing.slice(0, 5).map(c => ({
        id: c.key,
        icon: 'card',
        title: c.account.name,
        note: c.toPay?.due
          ? `${money(c.toPay.amount, c.account.currency)} due ${onDay(c.toPay.due, now).replace(/^on /, '')}`
          : 'Nothing due yet',
        value: money(c.owed, c.account.currency),
        to: c.account.id != null ? `/accounts/${c.account.id}` : undefined,
      })),
    },
  }
}

export function balance(name: string | null, { accounts, left: l }: Ledger): Answer {
  const account = accounts.find(a => a.name === name)
  if (account) {
    const has = account.balance ?? 0
    const owes = account.type === 'credit' || account.type === 'loan'
    return {
      say: owes
        ? has < -0.5
          ? `You owe ${bold(-has, account.currency)} on ${account.name}.`
          : `Nothing is owed on ${account.name}.`
        : `${account.name} has ${bold(has, account.currency)}.`,
      card: {
        kind: 'facts',
        facts: [
          {
            id: 'account',
            icon: 'card',
            title: `Open ${account.name}`,
            to: account.id != null ? `/accounts/${account.id}` : '/accounts',
          },
        ],
      },
    }
  }
  if (!l || !l.hasSpending) return NO_ACCOUNTS
  return {
    say: `${bold(l.money)} in the accounts you spend from. After what’s due, ${bold(Math.max(0, l.left))} of it is yours to spend.`,
    card: { kind: 'facts', facts: [{ id: 'accounts', icon: 'card', title: 'See your accounts', to: '/accounts' }] },
  }
}

export function debts({ debts: rows }: Ledger): Answer {
  const open = rows.filter(d => !d.archivedAt && !isSettled(d))
  if (!open.length) return { say: 'Nobody owes you, and you don’t owe anybody.', glad: true }
  const sum = (mine: boolean) =>
    roundMoney(open.filter(d => (d.type === 'owed_to_me') === mine).reduce((s, d) => s + outstanding(d), 0))
  const theirs = sum(true)
  const yours = sum(false)
  const parts = [theirs > 0.5 && `You’re owed ${bold(theirs)}`, yours > 0.5 && `you owe ${bold(yours)}`].filter(Boolean)
  const by = new Map<string, { name: string; amount: number }>()
  for (const d of open) {
    const who = d.contact || d.name || 'Somebody'
    const row = by.get(who) ?? { name: who, amount: 0 }
    row.amount += (d.type === 'owed_to_me' ? 1 : -1) * outstanding(d)
    by.set(who, row)
  }
  return {
    say: `${sentence(parts.join(', and '))}.`,
    card: {
      kind: 'facts',
      facts: [...by.values()]
        .sort((a, b) => Math.abs(b.amount) - Math.abs(a.amount))
        .slice(0, 4)
        .map(p => ({
          id: p.name,
          icon: 'bag',
          title: p.name,
          note: p.amount >= 0 ? 'Owes you' : 'You owe',
          value: money(Math.abs(p.amount)),
        })),
      more: { label: 'See Debts', to: '/debts' },
    },
  }
}
