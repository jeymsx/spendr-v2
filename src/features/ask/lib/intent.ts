import type { Look } from './advice/advice'
import type { Gate } from './gates'

/**
 * What somebody wants from Ask Spendr, once their words have been read.
 *
 * ── Why it stops here ──
 *
 * The phone reads the common ways of asking by itself (understand.ts), and
 * asks the model only about what it cannot. Either way the result is one of
 * these and nothing else: a kind of question and the few things it names. The
 * answer, and every figure in it, is worked out on the phone from the ledger
 * (answers/). So no balance, total or transaction is ever sent anywhere, and
 * a model that gets a question wrong can give the wrong answer to it but
 * never a made-up number.
 */

export const PERIODS = [
  'today',
  'yesterday',
  'this week',
  'last week',
  'this month',
  'last month',
  'since payday',
  'this year',
] as const
export type Period = (typeof PERIODS)[number]

/** What spending is being asked about: one of these, or all of it. */
export interface About {
  category?: string
  tag?: string
  /** Words to look for in the entries: "jollibee". */
  words?: string
}

export type Intent =
  /** What is still mine to spend? */
  | { do: 'left' }
  /** Can I buy this? Without an amount, it has to be asked for. */
  | { do: 'buy'; what: string; amount: number | null; when: 'now' | 'payday' }
  /** Without a period: this month, or for a tag, all of it. */
  | { do: 'spent'; about: About; period: Period | null }
  /** Where did it all go? */
  | { do: 'where'; period: Period }
  /** Can I save this much more a month? */
  | { do: 'save'; amount: number | null }
  /** What should I do with money that is coming? Without an amount, what is planned. */
  | { do: 'share'; amount: number | null }
  /** How are my limits doing this month? */
  | { do: 'limits' }
  /** Are my limits realistic? */
  | { do: 'budgets' }
  | { do: 'limit'; category: string | null; amount: number | null }
  /** Do my categories fit what I spend? */
  | { do: 'categories' }
  /** Days away or an event with money of its own. */
  | { do: 'trip'; name: string; start: string | null; end: string | null; budget: number | null }
  | { do: 'wish'; what: string; amount: number | null }
  | { do: 'goal'; what: string; amount: number | null; by: string | null }
  | { do: 'bills' }
  | { do: 'cards' }
  | { do: 'balance'; account: string | null }
  | { do: 'debts' }
  /** Clean up old entries. */
  | { do: 'tidy' }
  /** Something that was spent, received or moved, to be logged. */
  | { do: 'log'; text: string }
  /** How do I do this in the app? */
  | { do: 'help'; words: string }
  | { do: 'hello' }
  | { do: 'thanks' }
  /** Left to somebody else to answer (gates.ts). A loan has a payment to work out. */
  | { do: 'gate'; about: Gate; amount: number | null }
  /** Wants totals put into words (advice/advice.ts). `told` is what it said, for the next question. */
  | { do: 'advice'; look: Look[]; asked: string; told: string | null }
  /** Not something it can answer. */
  | { do: 'lost' }

export type IntentKind = Intent['do']

/** The names it may recognise: everything else in an answer comes from the ledger. */
export interface Known {
  categories: string[]
  accounts: string[]
  tags: string[]
  now: Date
}
