import { searchHelp } from '@/features/help/lib/helpSearch'

import { budgets, categories, limit, limits, save } from './answers/limits'
import { balance, bills, buy, cards, debts, left, spent, where } from './answers/money'
import { goal, trip, wish } from './answers/plans'
import { share } from './answers/share'

import type { Answer } from './answer'
import type { Intent } from './intent'
import type { Ledger } from './ledger'

/** Offered on an empty page, and again when a question was not understood. */
export const STARTERS = ['What can I spend today?', 'Can I save more?', 'Where did my salary go?']

const SMALL_WORDS = /\b(how|do|can|does|to|i|a|an|the|my|in|on|find|where|is|paano|pano|ko|ba|ang|ng|see)\b/gi

function help(words: string): Answer {
  const found = searchHelp(words.replace(SMALL_WORDS, ' '), { limit: 3 })
  if (!found.length)
    return {
      say: 'I couldn’t find that in Help.',
      card: { kind: 'facts', facts: [{ id: 'help', icon: 'help', title: 'Open Help', to: '/help' }] },
    }
  return {
    say: found.length === 1 ? 'This should help.' : 'One of these should help.',
    card: {
      kind: 'facts',
      facts: found.map(a => ({ id: a.id, icon: 'help' as const, title: a.title, to: `/help/${a.id}` })),
    },
  }
}

/** The answer to what was asked, from the ledger as it stands. */
export function answerFor(intent: Intent, ledger: Ledger): Answer {
  switch (intent.do) {
    case 'left':
      return left(ledger)
    case 'buy':
      return buy(intent, ledger)
    case 'spent':
      return spent(intent, ledger)
    case 'where':
      return where(intent.period, ledger)
    case 'save':
      return save(intent, ledger)
    case 'share':
      return share(intent, ledger)
    case 'limits':
      return limits(ledger)
    case 'budgets':
      return budgets(ledger)
    case 'limit':
      return limit(intent, ledger)
    case 'categories':
      return categories(ledger)
    case 'trip':
      return trip(intent, ledger)
    case 'wish':
      return wish(intent)
    case 'goal':
      return goal(intent, ledger)
    case 'bills':
      return bills(ledger)
    case 'cards':
      return cards(ledger)
    case 'balance':
      return balance(intent.account, ledger)
    case 'debts':
      return debts(ledger)
    case 'tidy':
      return {
        say: 'Tidy entries finds the ones that look out of place, like a misspelled name or the wrong category. Nothing changes until you say so.',
        card: {
          kind: 'offers',
          offers: [
            {
              id: 'tidy',
              icon: 'broom',
              title: 'Tidy entries',
              note: 'Categories and names',
              label: 'Open',
              action: { do: 'open', to: '/tidy' },
            },
          ],
        },
      }
    case 'log':
      return { say: '', card: { kind: 'log', text: intent.text } }
    case 'help':
      return help(intent.words)
    case 'hello':
      return { say: 'Hey! What can I help with?', next: STARTERS, glad: true }
    case 'thanks':
      return { say: 'Anytime.', glad: true }
    default:
      return { say: 'I can’t answer that one. I know your money, your budgets and how Spendr works.', next: STARTERS }
  }
}

/** Questions that wait on one figure, so the next thing said can be just that: "3,300". */
export function filledWith(intent: Intent, amount: number): Intent | null {
  switch (intent.do) {
    case 'buy':
    case 'wish':
    case 'goal':
    case 'share':
      return intent.amount == null ? { ...intent, amount } : null
    case 'limit':
      return intent.category && intent.amount == null ? { ...intent, amount } : null
    case 'trip':
      return intent.start && !intent.budget ? { ...intent, budget: amount } : null
    default:
      return null
  }
}
