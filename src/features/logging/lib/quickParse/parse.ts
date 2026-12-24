/** quickParse: "150 jollibee" to a transaction. Part of features/logging/lib/quickParse.ts. */

import { INFLOW_WORDS, SEED_MERCHANTS } from '@/features/logging/lib/quickParseSeed'
import { takeTags } from '@/features/tags/lib/tags'

import { matchAccount } from './accounts'
import { AMOUNT_OUTLIER_FACTOR, MIN_ROWS_FOR_AMOUNT } from './learn'
import { matchName, nearestMiss, readDate } from './match'
import { isNoise, norm, readAmount, readFee } from './text'

import type { Knowledge, ParseCtx } from './text'
import type { Recurring, Template } from '@/types'

/** Where a field's value came from, for the preview. */
export interface MatchVia {
  via: string
  value: string
  /** What was actually typed, for a typo. */
  typed?: string
}

/** What each field came from. */
export interface QuickParseMatched {
  fee?: boolean
  amount?: string
  fromAccount?: string
  toAccount?: string
  type?: MatchVia
  account?: MatchVia
  date?: string
  category?: MatchVia
}

/** What quickParse makes of a line. */
export interface QuickParseResult {
  type: string
  amount: number | null
  category: string | null
  account: string | null
  fromAccount: string | null
  toAccount: string | null
  description: string
  date: string | null
  /** A transfer fee typed alongside, "… 18 tf". */
  fee: number | null
  confident: boolean
  /** When it is wildly off your usual. */
  amountFlag: { median: number; n: number; phrase: string; direction: string } | null
  /** An existing bill this probably IS. */
  recurringMatch: Partial<Recurring> | null
  templateMatch: Partial<Template> | null
  /** Its #tags. Never on a transfer. */
  tags: string[]
  /** An account the line names that is not one of yours: "bpi cred" with only BPI Savings. */
  unknownAccount?: string
  /** It almost parsed as a transfer: see where it is set. */
  transferIssue?: { reason: 'same-account'; account: string } | { reason: 'unknown-account'; typed: string }
  matched: QuickParseMatched
}

/**
 * Parse a quick-log string.
 *
 * Everything is best-effort and nothing is required: the result always names a
 * `type` and carries whatever else it could work out, so the overlay can show
 * a live preview and the destination page can pre-fill what it has.
 *
 * @param ctx
 *   accounts, categories  - to resolve names against, and to refuse to
 *                           suggest anything the user no longer has
 *   knowledge             - from learnLedger. `merchantMap` is still accepted
 *                           as the category-only shorthand
 *   recurring, templates  - matched by name, so an existing bill is offered
 *                           rather than silently duplicated
 *   today
 */
export function quickParse(input: string | null | undefined, ctx: ParseCtx = {}): QuickParseResult {
  const {
    accounts = [],
    categories = [],
    recurring = [],
    templates = [],
    merchantMap,
    knowledge,
    today = new Date(),
  } = ctx

  // merchantMap is the category-only shorthand, and the only thing the parser
  // took before it learned accounts and amounts.
  const know: Knowledge = knowledge ?? {
    category: merchantMap ?? {},
    account: {},
    type: {},
    amount: {},
    keys: Object.keys(merchantMap ?? {}),
  }

  // Its #tags first: "#japan2027" is a word, not an amount.
  const { text, tags } = takeTags(String(input ?? '').trim())
  /* Every field starts null and is filled as evidence arrives, so the literal
     on its own infers `null` as the type of each - which makes every later
     assignment an error. Declared instead. */
  const result: QuickParseResult = {
    type: 'expense',
    amount: null,
    category: null,
    account: null,
    fromAccount: null,
    toAccount: null,
    description: '',
    date: null,
    fee: null, // a transfer fee typed alongside, "… 18 tf"
    confident: false,
    amountFlag: null, // { median, n, phrase } when it is wildly off your usual
    recurringMatch: null, // an existing bill this probably IS
    templateMatch: null,
    tags,
    matched: {}, // what each field came from, for the preview
  }
  if (!text) return result

  const acctNames = accounts.map(a => a?.name).filter((n): n is string => Boolean(n))
  const catNames = categories.map(c => c?.name).filter((n): n is string => Boolean(n))
  const hasCategory = (name: string) => catNames.some(c => c === name)
  const hasAccount = (name: string) => acctNames.some(a => a === name)
  // Words with a meaning of their own, so never half of an account's name.
  const taken = [...catNames, ...know.keys]

  // ── Fee, before anything else ──
  // Removed from the string first so the fee's number cannot be read as THE
  // amount, and so "18 tf" cannot end up inside the "to <account>" capture.
  let working = text
  const feeHit = readFee(text)
  if (feeHit) {
    result.fee = feeHit.amount
    result.matched.fee = true
    working = (text.slice(0, feeHit.at) + ' ' + text.slice(feeHit.at + feeHit.len)).replace(/\s*,\s*$/, '').trim()
  }

  // ── Amount ──
  const amt = readAmount(working)
  let rest = working
  if (amt) {
    result.amount = amt.amount
    result.matched.amount = amt.raw.trim()
    rest = (working.slice(0, amt.at) + ' ' + working.slice(amt.at + amt.len)).trim()
  }
  // Kept before anything is stripped out, for matching bills and templates -
  // both of which are named after things that also look like accounts.
  const afterAmount = rest

  // ── Direction ──
  //
  // A transfer is recognised by shape - "X to Y" - before the inflow words are
  // consulted, because "transfer 500 from maya to bpi" contains neither an
  // inflow word nor an expense one.
  //
  // The gate is that BOTH sides resolve to real accounts, and to different
  // ones. That is a far stronger signal than any keyword, and relying on it
  // alone is what lets "1000 gcash to cash" work - an earlier version also
  // required the literal word "from" or "transfer", so the most natural way to
  // phrase a transfer was the one way it did not understand.
  //
  // Nothing is lost by dropping the keyword. "150 lunch to go", "500 gift to
  // mom" and "200 back to school" all fail on the same guard, because neither
  // side of them is an account you hold.
  const xfer = /\bfrom\s+(.+?)\s+to\s+(.+?)$/i.exec(rest) || /\b(.+?)\s+to\s+(.+?)$/i.exec(rest)
  if (xfer) {
    const side = (s: string) => matchAccount(s, accounts, taken)?.name ?? matchName(s, acctNames)
    const a = side(xfer[1])
    const b = side(xfer[2])

    /*
      When it ALMOST parsed as a transfer, say so.

      Falling through to an expense in silence is the worst of the options.
      "200 from maya savings to maya" on a device with no Maya Savings account
      matches "Maya" on both sides, refuses the transfer, and quietly produces
      an expense on Maya described "Savings Maya" - which looks filled in and
      is wrong in the one way that costs money.

      Only raised when at least one side IS a real account, which is what
      separates a near-miss transfer from ordinary English: "150 lunch to go"
      and "500 gift to mom" resolve on neither side and say nothing. And only
      when that side says nothing else: "jeep to work (cash)" went to work.
    */
    const only = (s: string, name: string) =>
      !norm(s)
        .replace(norm(name), ' ')
        .split(' ')
        .some(w => !isNoise(w) && !/^(account|acct|wallet)$/.test(w))
    if (a && b ? a === b : (a && only(xfer[1], a)) || (b && only(xfer[2], b))) {
      result.transferIssue =
        a && b
          ? { reason: 'same-account', account: a }
          : { reason: 'unknown-account', typed: (a ? xfer[2] : xfer[1]).trim() }
    }

    if (a && b && a !== b) {
      result.type = 'transfer'
      result.fromAccount = a
      result.toAccount = b
      result.matched.fromAccount = a
      result.matched.toAccount = b
      result.date = readDate(rest, today).date
      result.description = ''
      // Money between your own accounts is not for anything.
      result.tags = []
      result.confident = result.amount != null
      return result
    }
  }

  // Whole words: a soldering iron is not something sold.
  const inflowWord = INFLOW_WORDS.find(w => new RegExp(`(^|\\s)${w}(s|ed)?(\\s|$)`).test(norm(rest)))
  if (inflowWord) {
    result.type = 'inflow'
    result.matched.type = { via: 'word', value: inflowWord }
  }

  // ── Account, as typed ──
  // The one with the most of its name in the line, so "maya savings" beats
  // "maya", and "bpi cred" is the card (./accounts.ts).
  const acct = matchAccount(rest, accounts, taken)
  if (acct) {
    if (acct.name) {
      result.account = acct.name
      result.matched.account = acct.exact
        ? { via: 'name', value: acct.name }
        : { via: 'typo', value: acct.name, typed: acct.said }
    } else result.unknownAccount = acct.said
    rest = norm(rest).replace(acct.said, ' ').replace(/\s+/g, ' ').trim()
  }

  // ── Date ──
  const d = readDate(rest, today)
  result.date = d.date
  if (d.word) {
    result.matched.date = d.word
    rest = norm(rest).replace(d.word, ' ').replace(/\s+/g, ' ').trim()
  }

  // ── Category ──
  //
  // Four sources, most trustworthy first: what you literally typed, the
  // longest phrase your own ledger recognises, the seed list, and only then a
  // near-miss on a word you probably mistyped.
  //
  // `phrase` is remembered because the account and amount indexes are keyed by
  // the same string: having worked out that "grab" is the merchant, the parser
  // already knows which account you pay it from.
  let phrase: string | null = null
  let phraseVia: string | null = null

  const typed = matchName(rest, catNames)
  if (typed) {
    result.category = typed
    result.matched.category = { via: 'name', value: typed }
    // Strip it, exactly as a named account is stripped a few lines up.
    //
    // "150 jollibee food gcash" was landing in the ledger described as
    // "Jollibee Food". The category name there is an INSTRUCTION, not part of
    // what you bought - you were telling the parser where to file it, and it
    // has now done that. Leaving the word in means every such row carries a
    // category name forever, and worse, the learner reads those rows back:
    // "food" gets reinforced as a merchant word by descriptions that only
    // contain it because the parser failed to remove it.
    //
    // Only for a TYPED category. One inferred from history came from words
    // like "lrt fare" that genuinely are the description.
    rest = norm(rest).replace(norm(typed), ' ').replace(/\s+/g, ' ').trim()
  } else {
    const learned = matchName(rest, know.keys)
    if (learned) {
      phrase = learned
      phraseVia = 'history'
      const c = know.category[learned]
      // Guard on hasCategory for the same reason the seed path does: a
      // suggestion pointing at a category you have since deleted or renamed
      // is worse than no suggestion at all.
      if (c && hasCategory(c)) {
        result.category = c
        result.matched.category = { via: 'history', value: learned }
      }
    }

    if (!result.category) {
      const hay = norm(rest)
      for (const [key, list] of Object.entries(SEED_MERCHANTS)) {
        const hit = list.find(m => hay === m || new RegExp(`(^|\\s)${m}(\\s|$)`).test(hay))
        if (!hit) continue
        const real = catNames.find(c => norm(c) === key) ?? catNames.find(c => norm(c).startsWith(key))
        if (real) {
          result.category = real
          result.matched.category = { via: 'merchant', value: hit }
          if (!phrase) {
            phrase = hit
            phraseVia = 'merchant'
          }
          break
        }
      }
    }

    // Last resort. Only reached when nothing matched exactly, so a near miss
    // is the best remaining explanation for what you typed.
    if (!result.category) {
      // Your own ledger first, the seed list second - the same order the exact
      // passes use, for the same reason.
      const learnedPairs = know.fuzzyTerms ?? know.keys.map((k): [string, string] => [k, k])
      const learnedHit = nearestMiss(rest, learnedPairs)
      const learnedCat = learnedHit ? know.category[learnedHit.key] : null

      // A category was found for it, so there was a hit.
      if (learnedCat && hasCategory(learnedCat)) {
        phrase = learnedHit!.key
        phraseVia = learnedHit!.distance === 0 ? 'history' : 'typo'
        result.category = learnedCat
        result.matched.category =
          learnedHit!.distance === 0
            ? { via: 'history', value: learnedHit!.key }
            : { via: 'typo', value: learnedHit!.key, typed: learnedHit!.word }
      } else {
        // Seed terms carry their category key rather than a phrase key, so the
        // pair's second slot is the SEED_MERCHANTS bucket name.
        const seedPairs: Array<[string, string]> = Object.entries(SEED_MERCHANTS).flatMap(([bucket, list]) =>
          list.map((term): [string, string] => [term, bucket]),
        )
        const seedHit = nearestMiss(rest, seedPairs)
        if (seedHit) {
          const real =
            catNames.find(c => norm(c) === seedHit.key) ?? catNames.find(c => norm(c).startsWith(seedHit.key))
          if (real) {
            result.category = real
            result.matched.category =
              seedHit.distance === 0
                ? { via: 'merchant', value: seedHit.token }
                : { via: 'typo', value: seedHit.token, typed: seedHit.word }
          }
        }
      }
    }
  }

  // ── Account, inferred ──
  // Only when you did not name one. The phrase that identified the merchant is
  // the same key the account index is under, so this costs one lookup.
  // And not when you named one that is not here: what you usually do is no answer to that.
  if (!result.account && !result.unknownAccount && phrase) {
    const a = know.account[phrase]
    if (a && hasAccount(a)) {
      result.account = a
      result.matched.account = { via: 'history', value: phrase }
    }
  }

  // ── Direction, corrected against what you have actually done ──
  //
  // INFLOW_WORDS above is a fixed English-and-Tagalog list, and a fixed list
  // cannot know your words. "Sideline", "Padala", "Rental", the name of the
  // person who pays you - all money coming IN, all booked as going OUT,
  // because nobody hardcoded them. Getting the SIGN wrong is the worst
  // mistake this parser can make: every other field is a mis-filing you can
  // see, and this one moves the balance the wrong way, twice over.
  //
  // So the ledger overrides the list, in both directions, for the same reason
  // it overrides SEED_MERCHANTS: nine rows of your own behaviour is better
  // evidence than a word someone guessed at. "Interest" is in the list as an
  // inflow, but if you have only ever paid interest on a card, it is yours.
  //
  // Transfers never reach here - that branch returns early - so this only
  // ever chooses between expense and inflow.
  if (phrase && phraseVia !== 'typo') {
    const learnedType = know.type?.[phrase]
    if ((learnedType === 'inflow' || learnedType === 'expense') && learnedType !== result.type) {
      result.type = learnedType
      result.matched.type = { via: 'history', value: phrase }
    }
  }

  // ── Is this amount like your others? ──
  // A hint, never a block. The common case it catches is a dropped or extra
  // zero, which is the one typo that costs real money to discover late.
  if (result.amount != null && phrase) {
    const stat = know.amount[phrase]
    if (stat && stat.n >= MIN_ROWS_FOR_AMOUNT) {
      const high = result.amount > stat.median * AMOUNT_OUTLIER_FACTOR
      const low = result.amount * AMOUNT_OUTLIER_FACTOR < stat.median
      if (high || low) {
        result.amountFlag = { median: stat.median, n: stat.n, phrase, direction: high ? 'high' : 'low' }
      }
    }
  }

  // ── Is this a bill you already have? ──
  // Matched against the text before accounts were stripped, because bills are
  // named after the things people also name accounts after.
  const liveBills = recurring.filter(
    (r): r is Partial<Recurring> & { name: string } => !!(r?.name && r.active !== false),
  )
  const billHit = matchName(
    afterAmount,
    liveBills.map(r => r.name),
  )
  if (billHit) result.recurringMatch = liveBills.find(r => r.name === billHit) ?? null

  const namedTemplates = templates.filter((t): t is Partial<Template> & { name: string } => !!t?.name)
  const tplHit = matchName(
    afterAmount,
    namedTemplates.map(t => t.name),
  )
  if (tplHit) {
    const tpl = namedTemplates.find(t => t.name === tplHit) ?? null
    result.templateMatch = tpl
    // A template you named is a stronger statement than anything inferred, so
    // it FILLS GAPS rather than being reported and ignored. It does not
    // overwrite: if the ledger or the text already answered a field, that
    // answer came from this sentence and the template's is generic.
    if (tpl) {
      if (!result.category && tpl.category && hasCategory(tpl.category)) {
        result.category = tpl.category
        result.matched.category = { via: 'template', value: tpl.name }
      }
      if (!result.account && tpl.account && hasAccount(tpl.account)) {
        result.account = tpl.account
        result.matched.account = { via: 'template', value: tpl.name }
      }
    }
  }

  // ── Description: whatever is left, tidied ──
  const leftover = rest
    .replace(/\b(transfer|from|to|for|at|paid|pay|spent|bought)\b/gi, ' ')
    .replace(/\(\s*\)/g, ' ')
    .replace(/\s+/g, ' ')
    .replace(/^[^\p{L}\d]+|[^\p{L}\d)]+$/gu, '')
  result.description = leftover.replace(/(^|[\s/(-])\p{L}/gu, c => c.toUpperCase())

  // Confident enough to skip the review step: an amount, and a category or a
  // description worth keeping.
  result.confident = result.amount != null && (!!result.category || !!result.description)
  return result
}
