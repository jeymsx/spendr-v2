import { canHaveBudget, levelOfPct } from '@/features/budget/lib/budgetLevels'
import { roundMoney } from '@/shared/lib/money/currency'

import { isNeed, limitsNow, median, niceLimit, usualFor, usualMonths } from '../ledger'
import { bold, count, listed, money, plural, sentence } from '../words'

import type { Answer, Change } from '../answer'
import type { Intent } from '../intent'
import type { Ledger, Usual } from '../ledger'

/**
 * Answers about limits: how they are doing, whether they are ones a person
 * could keep, and what to change to put more away.
 *
 * Every suggestion is what the last months already showed. A limit nobody has
 * ever kept to is not a plan, so none is offered; and a category that is a
 * choice, like Shopping, is not given a higher limit because it went over.
 */

/** Fewer full months than this is a guess, not a habit. */
const ENOUGH = 2

const NOT_YET = (u: Usual): Answer => ({
  say: `Not yet. I need ${ENOUGH} full months of entries to know what’s usual for you, and there ${u.months.length === 1 ? 'is one' : 'are none'} so far.`,
  next: ['How are my budgets?', 'Where did my money go?'],
})

/** How far past or under a limit is worth saying something about. */
const OVER = 1.08
const ROOMY = 0.8

export function limits(ledger: Ledger): Answer {
  const now = limitsNow(ledger)
  if (!now.length)
    return {
      say: 'You haven’t set any limits yet. I can suggest some from what you usually spend.',
      next: ['Suggest limits for me'],
    }
  const rows = now
    .map(l => ({ ...l, pct: l.limit > 0 ? (l.spent / l.limit) * 100 : l.spent > 0 ? 100 : 0 }))
    .sort((a, b) => b.pct - a.pct)
  const over = rows.filter(l => !l.forBill && l.spent > l.limit + 0.5)
  const near = rows.filter(l => !l.forBill && l.spent <= l.limit + 0.5 && levelOfPct(l.pct) !== 'ok')
  const room = roundMoney(rows.reduce((s, l) => s + Math.max(0, l.limit - l.spent), 0))
  const say = over.length
    ? `${listed(over.slice(0, 3).map(l => l.category))} ${over.length === 1 ? 'is' : 'are'} over.${near.length ? ` ${listed(near.slice(0, 2).map(l => l.category))} ${near.length === 1 ? 'is' : 'are'} close.` : ''} The rest have room.`
    : near.length
      ? `Good so far. Watch ${listed(near.slice(0, 2).map(l => l.category))}, ${near.length === 1 ? 'it’s' : 'they’re'} close to the limit.`
      : `All good. You have ${bold(room)} of room for the rest of the month.`
  return {
    say,
    glad: !over.length && !near.length,
    card: {
      kind: 'facts',
      facts: rows.slice(0, 4).map(l => ({
        id: l.category,
        category: l.category,
        title: l.category,
        note: `${money(l.spent)} of ${money(l.limit)}`,
        value: l.spent > l.limit + 0.5 ? `${money(l.spent - l.limit)} over` : `${money(l.limit - l.spent)} left`,
        to: `/categories/${encodeURIComponent(l.category)}`,
      })),
      more: { label: 'See Budget', to: '/budget' },
    },
    next: ['Is my budget realistic?'],
  }
}

/** Limits for somebody with none: the dearest few, at what they usually take. */
function first(ledger: Ledger, u: Usual): Answer {
  const names = ledger.categories.filter(canHaveBudget).map(c => c.name)
  const changes = names
    .map(category => ({ category, usual: usualFor(u, category) }))
    .filter(c => c.usual >= 100)
    .sort((a, b) => b.usual - a.usual)
    .slice(0, 4)
    .map(({ category, usual }): Change => ({
      category,
      note: `Usually ${money(usual)}`,
      from: 0,
      to: niceLimit(usual),
    }))
  if (!changes.length) return NOT_YET(u)
  return {
    say: 'You have no limits yet. These are close to what you usually spend, so they’re a fair place to start.',
    card: { kind: 'changes', changes },
  }
}

export function budgets(ledger: Ledger): Answer {
  const u = usualMonths(ledger)
  if (u.months.length < ENOUGH) return NOT_YET(u)
  const now = limitsNow(ledger).filter(l => !l.forBill && l.set > 0)
  if (!now.length) return first(ledger, u)

  const low: Change[] = []
  const roomy: Change[] = []
  let keep: { category: string; usual: number; set: number } | null = null
  for (const { category, set } of now) {
    const usual = usualFor(u, category)
    if (usual > set * OVER) {
      if (isNeed(category)) low.push({ category, note: `Usually ${money(usual)}`, from: set, to: niceLimit(usual) })
      else if (!keep || usual - set > keep.usual - keep.set) keep = { category, usual, set }
    } else if (usual > 0 && usual < set * ROOMY) {
      const to = niceLimit(usual * 1.05)
      if (to < set) roomy.push({ category, note: `Usually ${money(usual)}`, from: set, to })
    }
  }
  const bySize = (a: Change, b: Change) => Math.abs(b.to - b.from) - Math.abs(a.to - a.from)
  const changes = [...low.sort(bySize), ...roomy.sort(bySize)].slice(0, 5)
  const all = roundMoney(now.reduce((s, l) => s + l.set, 0))
  const next = roundMoney(all + changes.reduce((s, c) => s + c.to - c.from, 0))
  const comes = median(u.income)
  const tooMuch = comes > 0 && all > comes

  const said: string[] = []
  if (tooMuch)
    said.push(`Not quite. Your limits add up to ${bold(all)} a month, and about ${bold(comes)} usually comes in.`)
  if (changes.length) {
    const parts = [
      low.length &&
        `${low.length > 2 ? count(low.length) : listed(low.map(c => c.category))} ${low.length === 1 ? 'is' : 'are'} set too low`,
      roomy.length &&
        `${low.length ? `${count(roomy.length)} other${roomy.length === 1 ? '' : 's'}` : roomy.length > 2 ? count(roomy.length) : listed(roomy.map(c => c.category))} ${roomy.length === 1 ? 'has' : 'have'} room to spare`,
    ].filter((p): p is string => !!p)
    said.push(`${tooMuch ? '' : 'Mostly. '}${sentence(parts.join(', and '))}.`)
    said.push(
      Math.abs(next - all) < 0.5
        ? `Your total stays at ${bold(all)}.`
        : `Your total would go from ${money(all)} to ${bold(next)}.`,
    )
  } else if (!tooMuch && !keep) said.push('Yes. Every limit is close to what you usually spend.')
  else if (!tooMuch) said.push('Mostly. Your limits are close to what you usually spend, except one.')

  const cut =
    keep &&
    `I’d keep ${keep.category} at ${bold(keep.set)}. You usually spend ${bold(keep.usual)}, so that’s the one to cut back.`
  return {
    say: said.join(' '),
    card: changes.length ? { kind: 'changes', changes } : undefined,
    after: cut || undefined,
    glad: !changes.length && !tooMuch && !keep,
    next: ['Can I save more?'],
  }
}

/** What a category could give up: from the usual month down to its lightest ones. */
export function cuts(ledger: Ledger, u: Usual) {
  const now = limitsNow(ledger)
  const bills = new Set(now.filter(l => l.forBill).map(l => l.category))
  const set = new Map(now.map(l => [l.category, l.set]))
  return ledger.categories
    .filter(c => canHaveBudget(c) && !isNeed(c.name) && !bills.has(c.name))
    .map(c => {
      const months = [...(u.by.get(c.name) ?? [])].sort((a, b) => a - b).slice(0, 3)
      const light = months.length ? months.reduce((s, n) => s + n, 0) / months.length : 0
      const usual = usualFor(u, c.name)
      return { category: c.name, usual, gives: usual - light, from: set.get(c.name) ?? 0 }
    })
    .filter(c => c.gives >= 100)
    .sort((a, b) => b.gives - a.gives)
}

export function save({ amount }: Extract<Intent, { do: 'save' }>, ledger: Ledger): Answer {
  const u = usualMonths(ledger)
  if (u.months.length < ENOUGH) return NOT_YET(u)
  const can = cuts(ledger, u).slice(0, 4)
  const most = can.reduce((s, c) => s + c.gives, 0)
  if (most < 100)
    return {
      say: 'I don’t see an easy cut. What you spend by choice is already about the same every month, so more savings would have to come from bills or from more coming in.',
      next: ['Is my budget realistic?'],
    }

  const wanted = amount && amount > 0 ? amount : most
  const changes: Change[] = []
  let freed = 0
  for (const c of can) {
    if (freed >= wanted - 0.5) break
    const to = niceLimit(c.usual - Math.min(c.gives, wanted - freed))
    if (to >= c.usual || to <= 0) continue
    changes.push({ category: c.category, note: `Usually ${money(c.usual)}`, from: c.from, to })
    freed += c.usual - to
  }
  freed = roundMoney(freed)
  const n = changes.length
  const enough = !amount || freed >= amount * 0.95
  const light = 'It’s what you spent in your lightest months, so it shouldn’t feel tight.'
  return {
    say: !amount
      ? `About ${bold(freed)} more a month, with ${n === 1 ? 'one change' : `${count(n)} changes`}. ${light}`
      : enough
        ? `Yes, with ${n === 1 ? 'one change' : `${count(n)} changes`}. ${light}`
        : `Some of it. These free up about ${bold(freed)} a month. The rest would have to come from bills, or from more coming in.`,
    card: { kind: 'changes', changes },
    glad: enough,
  }
}

export function limit({ category, amount }: Extract<Intent, { do: 'limit' }>, ledger: Ledger): Answer {
  const cat = ledger.categories.find(c => c.name === category && canHaveBudget(c))
  if (!cat) return { say: 'Which category? Say it like “set Food to 6,000”.' }
  const from = cat.budget ?? 0
  const usual = usualFor(usualMonths(ledger), cat.name)
  const usually = usual > 0 ? ` You usually spend ${bold(usual)}.` : ''
  if (amount == null || !(amount > 0)) return { say: `What should the ${cat.name} limit be?${usually}` }
  if (Math.abs(from - amount) < 0.5) return { say: `${cat.name} is already at ${bold(from)}.${usually}` }
  return {
    say: `${from > 0 ? `${cat.name} is at ${bold(from)} now.` : `${cat.name} has no limit yet.`}${usually}`,
    card: {
      kind: 'changes',
      changes: [{ category: cat.name, note: from > 0 ? `Was ${money(from)}` : 'No limit yet', from, to: amount }],
    },
  }
}

/** A category this full of entries is hiding what they were. */
const CATCH_ALL = 'Others'
const WORDY = /[\p{L}]{3,}/u

/** The word that keeps coming up in these: what a category of their own would be called for. */
export function commonWord(descriptions: readonly string[]): { word: string; count: number } | null {
  const seen = new Map<string, number>()
  for (const d of descriptions) {
    const words = new Set(
      d
        .toLowerCase()
        .split(/[^\p{L}\p{N}]+/u)
        .filter(w => WORDY.test(w)),
    )
    for (const w of words) seen.set(w, (seen.get(w) ?? 0) + 1)
  }
  const top = [...seen].sort((a, b) => b[1] - a[1])[0]
  return top && top[1] >= 4 ? { word: top[0], count: top[1] } : null
}

export function categories(ledger: Ledger): Answer {
  const u = usualMonths(ledger)
  if (u.months.length < ENOUGH) return NOT_YET(u)
  const since = u.months[u.months.length - 1]
  const uses = new Map<string, string[]>()
  let all = 0
  let spent = 0
  const sums = new Map<string, number>()
  for (const [name, row] of u.by) {
    const s = row.reduce((a, b) => a + b, 0)
    sums.set(name, s)
    spent += s
  }
  for (const t of ledger.transactions) {
    if (t.type !== 'expense' || !(t.amount > 0) || String(t.date).slice(0, 7) < since) continue
    all++
    const name = t.category || CATCH_ALL
    uses.set(name, [...(uses.get(name) ?? []), String(t.description ?? '')])
  }

  const facts: NonNullable<Extract<Answer['card'], { kind: 'facts' }>>['facts'] = []
  const others = uses.get(CATCH_ALL) ?? []
  const word = commonWord(others)
  if (word)
    facts.push({
      id: 'others',
      category: CATCH_ALL,
      title: `Give “${word.word}” its own category`,
      note: `${plural(word.count, 'entry', 'entries')} now in Others`,
      to: `/categories/${CATCH_ALL}`,
    })
  else if (others.length > all * 0.15)
    facts.push({
      id: 'others',
      category: CATCH_ALL,
      title: 'Sort out Others',
      note: `${plural(others.length, 'entry', 'entries')} that could say more`,
      to: `/categories/${CATCH_ALL}`,
    })
  const [big] = [...sums].sort((a, b) => b[1] - a[1])
  if (big && spent > 0 && big[1] > spent * 0.45 && big[0] !== CATCH_ALL)
    facts.push({
      id: 'big',
      category: big[0],
      title: `Split up ${big[0]}`,
      note: `${Math.round((big[1] / spent) * 100)}% of what you spend`,
      to: `/categories/${encodeURIComponent(big[0])}`,
    })
  const idle = ledger.categories
    .filter(c => canHaveBudget(c) && c.name !== CATCH_ALL && c.name !== 'Transfer Fee')
    .map(c => ({ name: c.name, n: uses.get(c.name)?.length ?? 0 }))
    .filter(c => c.n <= 2)
  if (idle.length)
    facts.push({
      id: 'idle',
      icon: 'broom',
      title: idle.length === 1 ? `${idle[0].name} is hardly used` : `${sentence(count(idle.length))} are hardly used`,
      note:
        idle.length === 1
          ? plural(idle[0].n, 'entry', 'entries')
          : idle
              .slice(0, 3)
              .map(c => c.name)
              .join(', '),
      to: '/settings/categories',
    })

  if (!facts.length) return { say: 'Yes. They’re all in use, and none of them is hiding too much.', glad: true }
  return {
    say: `Mostly. ${facts.length === 1 ? 'One thing' : `${sentence(count(facts.length))} things`} would show more clearly where your money goes.`,
    card: { kind: 'facts', facts },
    after: 'Your balances won’t change, whatever you do with these.',
  }
}
