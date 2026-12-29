/** Which of your accounts a line means, shortened or misspelled. Part of features/logging/lib/quickParse.ts. */

import { SEED_MERCHANTS } from '@/features/logging/lib/quickParseSeed'

import { withinEdits } from './match'
import { isNoise, norm } from './text'

import type { Account } from '@/types'

/**
 * "bpi cred" is BPI Credit. Matching whole names only, it used to be BPI, the
 * savings account, because that name is in there whole: the money left the
 * wrong account and nothing on the screen said so.
 *
 * So each account is tried word by word, where a word may be the start of the
 * real one, a usual short form or a slip, and the account with the most of its
 * name in the line wins. At least one word has to be exact. And a line that
 * goes on to say what no account answers to - "bpi cred" with only BPI Savings
 * - names no account at all: `said` is what was typed, for asking about it.
 */
export interface AccountMatch {
  /** The account, or null when the line names one that is not here. */
  name: string | null
  /** The words that named it, as typed, lower case. */
  said: string
  /** Every word was the account's own. */
  exact: boolean
}

const SHORT: Record<string, string[]> = {
  credit: ['cc', 'cred', 'crd', 'creditcard'],
  savings: ['sav', 'savs', 'svgs', 'save', 'saving', 'ipon'],
  checking: ['chk', 'checkings', 'current'],
  debit: ['deb', 'db'],
  payroll: ['pay'],
}
/** Words that say what kind of account it is, and so can disagree with one. */
const KIND: Record<string, 'credit' | 'savings'> = {}
for (const kind of ['credit', 'savings'] as const) for (const w of [kind, ...SHORT[kind]]) KIND[w] = kind

/** In many accounts' names, so never enough to tell one by. */
const GENERIC = new Set([
  ...Object.keys(SHORT),
  ...['card', 'account', 'acct', 'wallet', 'bank', 'joint', 'personal', 'main', 'old', 'new', 'dollar', 'usd', 'php'],
])
const MERCHANTS = new Set(Object.values(SEED_MERCHANTS).flat())

const swapped = (a: string, b: string) => {
  if (a.length !== b.length) return false
  const i = [...a].findIndex((c, k) => c !== b[k])
  return i >= 0 && a.slice(0, i) + a[i + 1] + a[i] + a.slice(i + 2) === b
}

/** How far a typed word is from an account's: 0 exact, more for a guess, null for another word. */
function distance(said: string, real: string, alone: boolean): number | null {
  if (said === real) return 0
  if (SHORT[real]?.includes(said)) return 1
  if (!alone && said.length >= 3 && real.startsWith(said)) return 1
  // Four letters are one slip from half the dictionary: "maya" and "mayo", "mama".
  if (real.length < 5 || said[0] !== real[0] || MERCHANTS.has(said)) return null
  return withinEdits(said, real, real.length >= 9 ? 2 : 1) || swapped(said, real) ? 2 : null
}

/**
 * @param taken  words that are already something else: your categories, and the
 *   places your ledger knows. Half an account's name is never found in those.
 */
export function matchAccount(
  text: string,
  accounts: Array<Partial<Account>>,
  taken: Iterable<string> = [],
): AccountMatch | null {
  const words = norm(text).split(' ').filter(Boolean)
  if (!words.length) return null
  type Hit = { account: Partial<Account>; at: number; count: number; score: number; exact: boolean }
  let best: Hit | null = null
  // The longer name of two as good: GCash over Cash in "cash in gcash".
  const long = (h: Hit) => norm(h.account.name).length
  const offer = (h: Hit) => {
    if (!best || h.score > best.score || (h.score === best.score && long(h) > long(best))) best = h
  }

  for (const account of accounts) {
    const real = norm(account?.name).split(' ').filter(Boolean)
    if (!real.length) continue
    for (let i = 0; i < words.length; i++) {
      // "g cash", "union bank": one word written as two, and better than Cash, which is only half of it.
      if (real.length === 1 && i + 1 < words.length && words[i] + words[i + 1] === real[0]) {
        offer({ account, at: i, count: 2, score: 11, exact: false })
      }
      if (i + real.length > words.length) continue
      const off = real.map((r, j) => distance(words[i + j], r, real.length === 1))
      if (off.some(d => d === null) || (real.length > 1 && !off.includes(0))) continue
      const cost = (off as number[]).reduce((a, b) => a + b, 0)
      offer({ account, at: i, count: real.length, score: real.length * 10 - cost, exact: cost === 0 })
    }
  }

  // Half a name, when only one account has that word: "maya" for Maya Black alone.
  if (!best) {
    const other = new Set([...taken].map(norm))
    const having = (w: string) => accounts.filter(a => norm(a?.name).split(' ').includes(w))
    words.forEach((w, i) => {
      if (w.length < 3 || isNoise(w) || GENERIC.has(w) || MERCHANTS.has(w) || other.has(w)) return
      const [account, another] = having(w)
      if (account && !another) offer({ account, at: i, count: 1, score: 5, exact: false })
    })
  }
  /* The bank, when only one account is at it: "gotyme" for Travel Fund. Last,
     so an account that is called GoTyme is always the one meant, and never with
     two there, where picking one would take the money out of a guess. */
  if (!best) {
    const other = new Set([...taken].map(norm))
    const banks = accounts.map(account => ({ account, bank: norm(account?.bank).split(' ').filter(Boolean) }))
    for (const { account, bank } of banks) {
      const said = bank.join(' ')
      if (!said || MERCHANTS.has(said) || other.has(said)) continue
      if (banks.filter(b => b.bank.join(' ') === said).length > 1) continue
      const at = words.findIndex((_, i) => bank.every((b, j) => words[i + j] === b))
      if (at >= 0) offer({ account, at, count: bank.length, score: 5, exact: false })
    }
  }
  if (!best) return null

  const { account, at, count, exact } = best as Hit
  // "bpi" was matched and the line said "bpi cred".
  const next = words[at + count]
  const kind = next && KIND[next]
  if (kind) {
    const has =
      norm(account.name)
        .split(' ')
        .some(w => KIND[w] === kind) ||
      (kind === 'credit' && account.type === 'credit')
    if (!has) return { name: null, said: [...words.slice(at, at + count), next].join(' '), exact: false }
    if (kind === 'credit') return { name: account.name!, said: [...words.slice(at, at + count), next].join(' '), exact }
  }
  return { name: account.name!, said: words.slice(at, at + count).join(' '), exact }
}
