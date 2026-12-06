/** What the ledger teaches the quick parser: usual categories, accounts and amounts. Part of lib/quickParse.js. */

import { isNoise, norm } from './text'
/** @typedef {import('./text').LearnOpts} LearnOpts */
/** @typedef {import('./text').Knowledge} Knowledge */

// ── Learning parameters ─────────────────────────────────────────────────────
//
// These were SWEPT, not chosen. Against a real 1,019-row nine-month ledger,
// trained on the oldest 80% and scored on the 179 unseen transactions after
// it, with "today" set to each test row's own date so decay is honest.
//
// Headline, at the values below:
//
//     category    offered 75%   correct 80%   (86% excluding "Others")
//     account     offered 17%   correct 67%
//     direction   always        correct 93%
//
// Every knob is overridable via learnLedger's opts so the sweep can be re-run
// on a different ledger. See the notes on each.

/**
 * A category you used six months ago should not outvote last week's.
 *
 * MEASURED, on the real ledger, once the option was actually threaded
 * through to ageWeight - the first attempt read opts.halfLifeDays into a
 * local and never passed it, so every row of the first sweep silently ran
 * at 90 and I wrote up the resulting flat table as a finding about the data:
 *
 *     30 days   offered 74%   correct 80%
 *     60 days           75%           80%
 *     90 days           75%           80%   <- here
 *     180 days          74%           80%
 *     no decay          75%           79%
 *
 * So decay is not inert, but it is worth about one point of precision
 * against no decay at all, and on 179 test rows one point is one
 * transaction. Real, and indistinguishable from noise at this sample size.
 * 90 is at the optimum or tied for it.
 *
 * Kept at 90 on that basis rather than on conviction. The failure it guards
 * - a merchant you have genuinely stopped filing one way - is real, and this
 * ledger happens to contain almost none of them.
 */
const HALF_LIFE_DAYS = 90
/** A single word needs corroboration; a whole phrase does not. See phrasesOf. */
const MIN_ROWS_FOR_WORD = 2
/** A winner must be this many times the runner-up, or there is no winner. */
const CLEAR_FAVOURITE = 2
/** Below this many samples, "your usual amount" is not a thing yet. */
export const MIN_ROWS_FOR_AMOUNT = 3
/** How far from the median before an amount is worth mentioning. */
export const AMOUNT_OUTLIER_FACTOR = 8

/**
 * Accounts are held to a much higher bar than categories, and this is the
 * single most important thing the real-ledger sweep changed.
 *
 * WHICH account paid for something is far less predictable than WHAT it was.
 * This user moves money between MariBank, GCash and Maya constantly - 123
 * transfers in nine months - so the account is a fact about that week's cash
 * position, not a property of the merchant. Measured at the old category-level
 * thresholds, the account guess was offered on 51% of transactions and was
 * right 42% of the time: it was wrong more often than right, and a wrong
 * prefill on a money field is worse than an empty one.
 *
 * Sweeping lead x minimum rows, precision plateaus around 67% and never gets
 * better however strict it is. So the choice is how much WRONG to accept for
 * how much coverage, and 3/3 is where that trade stops improving:
 *
 *     lead 2, rows 1   offered 51%   correct 42%    53 wrong per 179
 *     lead 3, rows 3   offered 17%   correct 67%    10 wrong per 179
 *
 * Five times fewer wrong prefills for a third of the coverage. Worth it: the
 * ones it now offers are the habits that really are habits, and the preview
 * marks every inferred field as a guess rather than a fact.
 */
const ACCOUNT_LEAD = 3
const ACCOUNT_MIN_ROWS = 3

/**
 * Direction is the costliest field to get wrong - every other mistake is a
 * mis-filing you can see, this one moves the balance the wrong way by twice
 * the amount - so it needs a clearer lead than a category does.
 *
 * MEASURED: 92.2% at lead 2, 92.7% at lead 3, and flat above that.
 */
const TYPE_LEAD = 3

/**
 * Every key one description contributes, and how much each one is trusted.
 *
 * Three kinds, and the distinction is the whole fix for the noise problem:
 *
 *   the FULL description   "sm supermarket"   strong
 *   each adjacent PAIR     "milk tea"         strong
 *   each single WORD       "jollibee"         weak
 *
 * Strong keys are believed on a single transaction, because you wrote the
 * whole thing and it means what it says. Weak keys need corroboration, because
 * a description is mostly connective tissue: "Lunch with team" contributes
 * three words of which two are meaningless on their own.
 *
 * Pairs are how a multi-word merchant survives. Before this, "SM Supermarket"
 * was learned as "sm" and "supermarket" separately, and "sm" was then thrown
 * away for being under the length floor - so the one thing you would actually
 * type was the one thing it could not learn.
 *
 * @param {string} desc
 * @returns {Array<{key: string, strong: boolean}>}
 */
function phrasesOf(desc) {
  const words = norm(desc).split(' ').filter(Boolean)
  if (!words.length) return []

  const out = []
  // The full description, as long as it is not made entirely of noise.
  if (words.some(w => !isNoise(w))) out.push({ key: words.join(' '), strong: true })

  for (let i = 0; i + 1 < words.length; i++) {
    if (isNoise(words[i]) || isNoise(words[i + 1])) continue
    out.push({ key: `${words[i]} ${words[i + 1]}`, strong: true })
  }
  for (const w of words) {
    // Two characters, not three: "SM" and "7E" are real merchants here. The
    // length floor used to be the reason "sm" could never be learned; the
    // evidence bar is a better guard than a character count.
    if (w.length < 2 || isNoise(w)) continue
    out.push({ key: w, strong: false })
  }

  // One entry per key, preferring the strong reading. "Grab" is both a full
  // description and a word; it should be believed on one transaction.
  const best = new Map()
  for (const p of out) {
    const cur = best.get(p.key)
    if (!cur || (p.strong && !cur.strong)) best.set(p.key, p)
  }
  return [...best.values()]
}

/** How much a transaction from `dateStr` still counts, today.
 *  @param {string} dateStr @param {number} nowMs @param {number} [halfLife] */
function ageWeight(dateStr, nowMs, halfLife = HALF_LIFE_DAYS) {
  if (!dateStr) return 1
  const t = Date.parse(dateStr)
  if (!Number.isFinite(t)) return 1
  const days = (nowMs - t) / 86_400_000
  if (!(days > 0)) return 1          // today, or dated forward
  return Math.pow(0.5, days / halfLife)
}

/**
 * The most-weighted entry, or null when nothing clearly leads.
 *
 * Ties and near-ties return null on purpose. "load" filed half under Bills and
 * half under Transpo has no right answer, and a coin flip that fills in a
 * field is worse than an empty field you can see is empty.
 *
 * @param {Map<string, number>} counts @param {number} [lead]
 * @returns {string|null}
 */
function winner(counts, lead = CLEAR_FAVOURITE) {
  if (!counts.size) return null
  const ranked = [...counts.entries()].sort((a, b) => b[1] - a[1])
  const [top, n] = ranked[0]
  const runnerUp = ranked[1]?.[1] ?? 0
  if (runnerUp && n < runnerUp * lead) return null
  return top
}

/** @param {number[]} nums */
function median(nums) {
  const s = [...nums].sort((a, b) => a - b)
  const mid = s.length >> 1
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2
}

/**
 * Everything this user's own ledger can teach the parser.
 *
 * Returns four indexes keyed by the same phrases:
 *
 *   category  what you file this under
 *   account   which account you pay it from - the field a model could never
 *             know, and the one that saves the most taps
 *   type      expense or inflow, so money coming IN is not booked as going
 *             out just because nobody hardcoded the word for it
 *   amount    { median, n }, so an order-of-magnitude typo can be questioned
 *   keys      every phrase worth matching against, longest-first at lookup
 *
 * Recency-weighted with a 90-day half-life, so a category you have moved on
 * from fades rather than competing forever. Evidence, though, is counted RAW:
 * how many transactions back a rule is a question about corroboration, not
 * about how recent they were, and decaying it would let a well-established
 * old habit fall below the bar and vanish.
 *
 * Takes PARTIAL rows. Every field it reads is guarded, and the tests hand it
 * two-field objects deliberately - the shape it needs is "something with a
 * description", not a whole ledger entry.
 *
 * @param {Array<Partial<Transaction>>} transactions rows from db.transactions -
 *                all of them, every account and type. Nothing is account-scoped.
 * @param {LearnOpts} [opts]
 * @returns {Knowledge}
 */
export function learnLedger(transactions = [], opts = {}) {
  const nowMs = opts.now != null ? new Date(opts.now).getTime() : Date.now()
  // Overridable so the thresholds can be swept against a real ledger rather
  // than argued about. The defaults above are what shipped; every override
  // here exists because holdout measurement moved it.
  const halfLife    = opts.halfLifeDays   ?? HALF_LIFE_DAYS
  const minRows     = opts.minRowsForWord ?? MIN_ROWS_FOR_WORD
  const catLead     = opts.categoryLead   ?? CLEAR_FAVOURITE
  const acctLead    = opts.accountLead    ?? ACCOUNT_LEAD
  const acctMinRows = opts.accountMinRows ?? ACCOUNT_MIN_ROWS
  const typeLead    = opts.typeLead       ?? TYPE_LEAD

  /** @type {Map<string, {rows: number, strong: boolean, cat: Map<string, number>, acct: Map<string, number>, kind: Map<string, number>, amounts: number[]}>} */
  const stats = new Map()
  for (const tx of transactions) {
    if (!tx?.description) continue
    const w = ageWeight(tx.date, nowMs, halfLife)
    for (const { key, strong } of phrasesOf(tx.description)) {
      let s = stats.get(key)
      if (!s) {
        s = { rows: 0, strong: false, cat: new Map(), acct: new Map(), kind: new Map(), amounts: [] }
        stats.set(key, s)
      }
      s.rows++
      if (strong) s.strong = true
      if (tx.category) s.cat.set(tx.category, (s.cat.get(tx.category) ?? 0) + w)
      if (tx.account) s.acct.set(tx.account, (s.acct.get(tx.account) ?? 0) + w)
      if (tx.type) s.kind.set(tx.type, (s.kind.get(tx.type) ?? 0) + w)
      if (Number.isFinite(tx.amount) && tx.amount > 0) s.amounts.push(Math.abs(tx.amount))
    }
  }

  /** @type {Record<string, string>} */ const category = {}
  /** @type {Record<string, string>} */ const account  = {}
  /** @type {Record<string, string>} */ const type     = {}
  /** @type {Record<string, {median: number, n: number}>} */ const amount = {}
  for (const [key, s] of stats) {
    if (!s.strong && s.rows < minRows) continue
    const c = winner(s.cat, catLead)
    if (c) category[key] = c
    // Accounts are held to a HIGHER bar than categories - see ACCOUNT_LEAD.
    const a = s.rows >= acctMinRows ? winner(s.acct, acctLead) : null
    if (a) account[key] = a
    const k = winner(s.kind, typeLead)
    if (k) type[key] = k
    if (s.amounts.length >= MIN_ROWS_FOR_AMOUNT) {
      amount[key] = { median: median(s.amounts), n: s.amounts.length }
    }
  }

  const keys = [...new Set([
    ...Object.keys(category), ...Object.keys(account), ...Object.keys(type),
  ])]

  /*
    What a typo is allowed to reach, as [token, the key it stands for].

    Built once here rather than on each keystroke, because fuzzy matching is
    the only part of parsing that is not O(small) - a nine-month ledger can
    carry a few thousand keys and this runs on every character typed.

    Multi-word keys contribute their individual words, so "supermrket" can
    still find "sm supermarket". Without that, the phrase index - which is the
    thing that made multi-word merchants work at all - would be exactly the
    part typo tolerance could not see.
  */
  /** @type {Array<[string, string]>} */
  const fuzzyTerms = []
  /** @type {Set<string>} */
  const claimed = new Set()
  // Fewest words first, so the token "grab" is claimed by the key "grab"
  // rather than by "grab airport" - a token should stand for the narrowest
  // key that contains it, not the first one encountered.
  const byWordCount = [...keys].sort(
    (a, b) => a.split(' ').length - b.split(' ').length || a.length - b.length,
  )
  for (const key of byWordCount) {
    for (const token of key.split(' ')) {
      if (isNoise(token) || token.length < 5) continue
      if (claimed.has(token)) continue
      claimed.add(token)
      fuzzyTerms.push([token, key])
    }
  }

  return { category, account, type, amount, keys, fuzzyTerms }
}

/**
 * The category half of learnLedger.
 *
 * Kept as its own export because "what does my ledger say this word means" is
 * a question worth being able to ask on its own, and because it is what the
 * parser's `merchantMap` option takes.
 */
/** @param {Array<Partial<Transaction>>} transactions @param {LearnOpts} [opts] */
export function learnMerchants(transactions = [], opts = {}) {
  return learnLedger(transactions, opts).category
}
