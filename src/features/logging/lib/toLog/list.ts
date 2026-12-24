import { tagsOn } from '@/features/tags/lib/tags'
import { receivedLeg } from '@/features/transactions/lib/transferLegs'
import { formatWhole } from '@/shared/lib/money/currency'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { cleanTags } from '@/shared/lib/tagWords'

import { alreadyLogged } from './already'
import { missing } from './entry'

import type { Missing, ToLog } from './entry'
import type { Transaction, TripRow } from '@/types'

/**
 * A list of things to log, as it stands: what was read, with what the person
 * has changed over it. Kept apart from what was read, so that an answer from
 * smart logging that comes in late never undoes something changed by hand.
 */
export interface Fix {
  amount?: number | null
  what?: string
  category?: string
  account?: string
  toAccount?: string
  day?: string
  tags?: string[]
  skip?: boolean
  /** Looks logged already, and it is to be logged all the same. */
  again?: boolean
}
export type Fixes = Partial<Record<string, Fix>>

/**
 * What stands between an entry and being logged; null for one that is ready.
 * `rate` is a transfer between two currencies with nothing to convert it by,
 * which only its own form can ask about.
 */
export type Waiting = Missing | 'already' | 'skip' | 'rate' | null

export interface ListItem {
  entry: ToLog
  waiting: Waiting
  /** The row in the ledger it looks like. */
  like?: Transaction
}

export interface Chosen {
  /** YYYY-MM-DD, for every one that gives no day of its own. */
  day: string
  /** Paid from, for every one that names no account. */
  account: string | null
  /** Trips, whose days put their tag on what was spent in them. */
  trips?: readonly TripRow[]
}

/** Whether it takes the list's account: one that names none, and not a transfer, which has two. */
export const takesAccount = (e: ToLog) => e.type !== 'transfer' && !e.account && !e.unknownAccount

/**
 * The tags it starts with, as the add forms start (useEntryTags): the ones
 * written, and for spending, the trip its day falls in.
 */
export const tagsFor = (e: Pick<ToLog, 'type' | 'day' | 'tags'>, trips?: readonly TripRow[] | null): string[] =>
  cleanTags([...(e.tags ?? []), ...(e.type === 'expense' && e.day ? tagsOn(trips, e.day) : [])])

export function listOf(read: ToLog[], fixes: Fixes, chosen: Chosen, txs: Transaction[]): ListItem[] {
  const entries = read.map(e => {
    const { again: _again, ...fix } = fixes[e.key] ?? {}
    const out: ToLog = { ...e, ...(takesAccount(e) ? { account: chosen.account } : {}), ...fix }
    out.day ??= chosen.day
    const tags = fix.tags ?? tagsFor(out, chosen.trips)
    delete out.tags
    if (tags.length && out.type !== 'transfer') out.tags = tags
    return out
  })
  const like = alreadyLogged(
    entries.filter(e => !e.skip),
    { day: chosen.day, txs },
  )
  return entries.map(entry => {
    const same = fixes[entry.key]?.again ? undefined : like.get(entry.key)
    const waiting: Waiting = entry.skip
      ? 'skip'
      : (missing(entry) ?? (same ? 'already' : hasNoRate(entry) ? 'rate' : null))
    return { entry, waiting, ...(same ? { like: same } : {}) }
  })
}

const hasNoRate = (e: ToLog) =>
  e.type === 'transfer' &&
  !receivedLeg({ type: 'transfer', amount: e.amount!, fromAccount: e.account!, toAccount: e.toAccount! }).ok

/** Needs the person before it can be logged: at the top when the list opens. An account they pick once is not that. */
export const needsLook = ({ entry, waiting }: ListItem) =>
  waiting === 'amount' || waiting === 'toAccount' || waiting === 'already' || !!entry.unknownAccount

/** An amount as it was written: "₱26" for 26, and centavos only where there are some. */
export function moneyWords(n: number, account: string | null) {
  const currency = currencyOfAccountName(account)
  return Number.isInteger(n) ? formatWhole(n, currency) : fmt(n, currency)
}

/** Its amount as a list shows it: money in has its plus. */
export const amountWords = (e: ToLog) =>
  e.amount ? `${e.type === 'inflow' ? '+' : ''}${moneyWords(e.amount, e.account)}` : ''

/**
 * The button at the bottom: "Log 6 for ₱3,156", "Log both for ₱430", "Log ₱95".
 * No sum over things that do not add up - money in with money out, or two currencies.
 */
export function logWords(ready: ToLog[], of: number): string {
  const n = ready.length
  if (!n) return 'Log'
  const kinds = new Set(ready.map(e => `${e.type} ${currencyOfAccountName(e.account)}`))
  const count = n === 2 && of === 2 ? 'both' : String(n)
  if (kinds.size > 1) return `Log ${count}`
  const sum = Math.round(ready.reduce((s, e) => s + (e.amount ?? 0), 0) * 100) / 100
  const all = moneyWords(sum, ready[0].account)
  return n === 1 && of === 1 ? `Log ${all}` : `Log ${count} for ${all}`
}

/** What the toast says once it is done. */
export function loggedWords(done: ToLog[]): string {
  const n = done.length
  if (done.every(e => e.type === 'expense')) return n === 1 ? 'Expense logged' : `${n} expenses logged`
  if (n === 1) return done[0].type === 'transfer' ? 'Transfer logged' : 'Income logged'
  return `${n} logged`
}
