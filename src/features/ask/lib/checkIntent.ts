import { amountSpots } from '@/features/logging/lib/quickParse/amounts'

import { LOOKS, USUAL_LOOKS } from './advice/advice'
import { comingIn } from './coming'
import { PERIODS } from './intent'
import { supposes } from './understand'

import type { Intent, Known } from './intent'

/**
 * What the server made of a question (supabase/functions/spendr-ai, task
 * `ask`), turned into one of the kinds the app can answer.
 *
 * Checked again here: an amount has to be written in the question, and a
 * category, an account or a tag has to be one of theirs. What fails is left
 * out, and the answer asks for it, or does without. No figure in an answer
 * ever comes from this: it only picks which of them to work out.
 */

const DAY = /^\d{4}-\d{2}-\d{2}$/
const isObject = (v: unknown): v is Record<string, unknown> => !!v && typeof v === 'object' && !Array.isArray(v)
const upper = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

export function checkIntent(sent: unknown, said: string, known: Known): Intent | null {
  if (!isObject(sent)) return null
  const own = (list: string[], v: unknown) => (typeof v === 'string' && list.includes(v) ? v : null)
  const written = amountSpots(said).map(s => s.amount)
  const amount = typeof sent.amount === 'number' && written.includes(sent.amount) ? sent.amount : null
  const what = typeof sent.what === 'string' && sent.what.length <= 80 ? sent.what.trim() : ''
  const category = own(known.categories, sent.category)
  const tag = own(known.tags, sent.tag)
  const day = (v: unknown) => (typeof v === 'string' && DAY.test(v) ? v : null)
  const period = PERIODS.find(p => p === sent.period) ?? null

  switch (sent.do) {
    case 'left':
    case 'limits':
    case 'budgets':
    case 'categories':
    case 'bills':
    case 'cards':
    case 'debts':
    case 'tidy':
    case 'hello':
    case 'thanks':
    case 'lost':
      return { do: sent.do }
    case 'buy':
      return { do: 'buy', what, amount, when: 'now' }
    case 'spent': {
      const about = category ? { category } : tag ? { tag } : what ? { words: what } : {}
      return { do: 'spent', about, period }
    }
    case 'where':
      return { do: 'where', period: period ?? 'this month' }
    case 'save':
      return { do: 'save', amount }
    case 'limit':
      return { do: 'limit', category, amount }
    case 'trip':
      return what ? { do: 'trip', name: upper(what), start: day(sent.start), end: day(sent.end), budget: amount } : null
    case 'wish':
      return what ? { do: 'wish', what, amount } : null
    case 'goal':
      return what ? { do: 'goal', what, amount, by: day(sent.end) } : null
    case 'balance':
      return { do: 'balance', account: own(known.accounts, sent.account) }
    // Only what has an amount in it can be logged, and only once it has happened.
    case 'log':
      return written.length && !supposes(said) ? { do: 'log', text: said } : null
    case 'help':
      return { do: 'help', words: said }
    case 'share':
      return { do: 'share', amount: comingIn(said.toLowerCase()) }
    case 'invest':
    case 'expert':
    case 'other':
      return { do: 'gate', about: sent.do, amount: null }
    case 'loan':
      return { do: 'gate', about: 'loan', amount }
    case 'advice': {
      const look = LOOKS.filter(l => Array.isArray(sent.look) && sent.look.includes(l))
      return { do: 'advice', look: look.length ? look : USUAL_LOOKS, asked: said, told: null }
    }
    default:
      return null
  }
}
