/**
 * Turn "150 jollibee" into a transaction.
 *
 * ── Why a parser and not a language model ──
 *
 * The obvious modern answer is to post the string to a free model and read back
 * JSON. It is the wrong answer here, for four reasons that are specific to this
 * app rather than general squeamishness:
 *
 *   1. Spendr is offline-first. That is not a feature, it is the premise - the
 *      whole database is local and sync is optional. A quick-log that needs a
 *      network fails exactly when you most want it: on the MRT, in a mall
 *      basement, on a dead prepaid load.
 *
 *   2. It has to feel instant. This parser runs in well under a millisecond,
 *      so the preview updates as you type. A hosted call is 0.5-3s, and the
 *      FREE tiers are the slowest and the most rate-limited of all. "Quick"
 *      log that takes three seconds is not quick.
 *
 *   3. The grammar is tiny and closed. Amount, merchant, maybe an account,
 *      maybe a date. That is a regex and a lookup, not a reasoning problem.
 *
 *   4. It would send your spending to a third party. The privacy policy in
 *      Settings promises no analytics and that your financial data goes
 *      nowhere unless you turn on sync - and a model
 *      reading every line you type would break that. The promise is worth
 *      more than this feature.
 *
 * And one reason a parser is actually BETTER: it can learn from your own
 * ledger. `learnLedger` reads what you have historically done with a merchant,
 * so "jollibee" maps to whatever YOU call it - Food, or Dining Out, or Vices -
 * rather than to a model's guess about a Filipino fast-food chain. That gets
 * more accurate the longer you use the app, which is the opposite of how a
 * fixed prompt behaves.
 *
 * Where a model would genuinely help is the long tail - "split the 900 dinner
 * three ways", "gas 1200 charge to maya credit next friday". The intended shape
 * for that is: parse locally, and when confidence is low, OFFER to ask a model
 * rather than doing it silently. That is a v2, and it stays opt-in.
 */
/* The front door: callers and tests import from here; the work lives in
   ./quickParse/: learn (what the ledger teaches), text (amounts, fees and
   words), match (names, typos and dates) and parse (quickParse itself). */

export {
  learnLedger,
  learnMerchants,
} from './quickParse/learn'
export {
  quickParse,
} from './quickParse/parse'

/** @typedef {import('./quickParse/text').Knowledge} Knowledge */
/** @typedef {import('./quickParse/text').LearnOpts} LearnOpts */
/** @typedef {import('./quickParse/text').ParseCtx} ParseCtx */
