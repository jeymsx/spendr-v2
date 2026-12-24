import { monthsUntil } from '@/features/goals/lib/goals'
import { untilWords } from '@/features/payday/lib/leftWords'
import { coolDaysFor } from '@/features/wishlist/lib/wishes'
import { roundMoney } from '@/shared/lib/money/currency'
import { normalizeTag } from '@/shared/lib/tagWords'
import { toDateInput } from '@/shared/lib/txDate'

import { bold, daysWords, money, plural, priceOf } from '../words'

import type { Answer } from '../answer'
import type { Intent } from '../intent'
import type { Ledger } from '../ledger'

/** Answers that set something up: a trip, a wish, a goal. Each is offered, and made only on a press. */

export function trip(intent: Extract<Intent, { do: 'trip' }>, { trips, left: l, now }: Ledger): Answer {
  const tag = normalizeTag(intent.name)
  if (!tag) return { say: 'What should I call it?' }
  if (!intent.start || !intent.end) return { say: `When is ${intent.name}? Say it like “Dec 26 to 28”.` }
  const when = daysWords(intent.start, intent.end)
  if (!intent.budget) return { say: `How much do you want to spend on ${intent.name}?` }

  const there = trips.find(t => t.tag === tag && t.start === intent.start && t.end === intent.end)
  if (there)
    return {
      say: `You already have #${tag} for ${when}.`,
      card: {
        kind: 'facts',
        facts: [{ id: 'trip', icon: 'bag', title: `Open #${tag}`, to: `/tags/${encodeURIComponent(tag)}` }],
      },
    }

  // Its money comes out of what is left when it falls before the next pay.
  const before = l && l.period.kind === 'payday' && intent.start < toDateInput(l.period.until)
  const after = before ? roundMoney(l.left - intent.budget) : null
  const rest =
    after == null
      ? ''
      : after >= 0
        ? ` That leaves ${bold(after)} for everything else ${untilWords(l!.period, now)}.`
        : ` That’s ${bold(-after)} more than you have left ${untilWords(l!.period, now)}.`
  return {
    say: `${intent.name}, ${when}, with ${bold(intent.budget)}.${rest}`,
    card: {
      kind: 'offers',
      offers: [
        {
          id: 'trip',
          icon: 'bag',
          title: `#${tag}`,
          note: `${when} · ${money(intent.budget)}`,
          label: 'Set up',
          action: { do: 'trip', tag, start: intent.start, end: intent.end, budget: intent.budget },
          done: { title: `#${tag} is set up`, note: 'It’s on Budget, under Trips' },
        },
      ],
    },
    after:
      'What you log on those days gets the tag, and your monthly limits stay as they are. If Reminders is on, I’ll tell you what’s left at 9 each night.',
    glad: after == null || after >= 0,
  }
}

export function wish({ what, amount }: Extract<Intent, { do: 'wish' }>): Answer {
  if (!what) return { say: 'What do you want to add?' }
  if (amount == null) return { say: priceOf(what) }
  const days = coolDaysFor(amount)
  return {
    say: `${what} for ${bold(amount)}. I’ll ask in ${plural(days, 'day')} if you still want it.`,
    card: {
      kind: 'offers',
      offers: [
        {
          id: 'wish',
          icon: 'gift',
          title: 'Put it on your wishlist',
          note: `Wait ${plural(days, 'day')}, then decide`,
          label: 'Add',
          action: { do: 'wish', name: what, price: amount, days },
          done: { title: 'On your wishlist', note: `I’ll ask again in ${plural(days, 'day')}` },
        },
      ],
    },
  }
}

export function goal({ what, amount, by }: Extract<Intent, { do: 'goal' }>, { now }: Ledger): Answer {
  const name = what || 'Savings'
  if (amount == null) return { say: `How much do you need for ${name.toLowerCase()}?` }
  const months = Math.max(1, Math.ceil(monthsUntil(by, now) ?? 0))
  const each = by ? amount / months : 0
  const when = by ? new Date(`${by}T12:00:00`).toLocaleDateString('en-PH', { month: 'long', year: 'numeric' }) : null
  return {
    say: when
      ? `${bold(amount)} by ${when} is about ${bold(Math.ceil(each))} a month.`
      : `${bold(amount)} for ${name.toLowerCase()}. You can give it a date later.`,
    card: {
      kind: 'offers',
      offers: [
        {
          id: 'goal',
          icon: 'target',
          title: name,
          note: when ? `${money(amount)} by ${when}` : money(amount),
          label: 'Start',
          action: { do: 'goal', name, target: amount, by },
          done: {
            title: 'Goal started',
            note: when ? `${money(Math.ceil(each))} a month gets you there` : 'It’s in Goals',
          },
        },
      ],
    },
    next: by ? ['Can I save more?'] : undefined,
  }
}
