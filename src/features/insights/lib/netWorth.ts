import { bucketOf } from '@/features/accounts/lib/accountMeta'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { byPerson, totals as peopleTotals } from '@/features/logging/lib/people'
import { convert, sumInBase } from '@/shared/lib/money/fx'

import type { Bucket } from '@/features/accounts/lib/accountMeta'
import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, Debt, Transaction } from '@/types'

/** The two figures of a card's status this reads (features/accounts/lib/creditCycle's
 *  getCreditStatus), signed first: an overpaid card holds a credit. */
export interface CreditFigures {
  signedBalance?: number | null
  currentBalance?: number | null
}

/** What netWorthBreakdown answers with. */
export interface NetWorthBreakdown {
  spending: number
  savings: number
  invested: number
  credit: number
  loans: number
  owedToYou: number
  youOwe: number
  people: number
  /** What you could spend today: cash, wallets and banks, less the cards. */
  liquid: number
  total: number
  missing: string[]
  has: { invested: boolean; loans: boolean; people: boolean }
}

/**
 * Net worth, and the piles it is made of - one definition for every screen.
 *
 *   + spending   cash and wallets
 *   + savings    banks and deposits
 *   + invested   investments, at the value you last typed
 *   − credit     what every card currently owes
 *   − loans      what every loan still owes (their balances are stored negative)
 *   ± people     what people owe you, less what you owe them - only when
 *                "Count debts" is on in Preferences
 *
 * Home, the Accounts list, Insights, the recap and the PDF each used to work
 * this out for themselves, three different ways, and they agreed only because
 * cards were the one thing you could owe on. Investments and loans would have
 * made every copy wrong in its own direction, so they all ask here.
 *
 * ── Currencies ──
 *
 * `view` is the currency the answer is expressed in; accounts are converted
 * into it at today's rate and anything that cannot be priced is reported in
 * `missing` rather than quietly valued at nothing (see shared/lib/money/fx.ts). Debts carry
 * no currency of their own and are in the ledger's, `ledger`.
 *
 * `scope` narrows the accounts first - the Home wallet's "separated" mode,
 * which counts only the accounts held in one currency. Debts count there only
 * while the view IS the ledger's currency, since that is the one they are in.
 */
export function netWorthBreakdown({
  accounts,
  transactions,
  view,
  ledger = view,
  rates,
  debts = [],
  includeDebts = false,
  scope,
  creditStatus,
}: {
  accounts: Account[] | null | undefined
  /** Every row, unfiltered: a card owes its future installments too. */
  transactions: Transaction[] | null | undefined
  /** The currency to answer in. */
  view: string
  /** The ledger's own currency; defaults to `view`. */
  ledger?: string
  rates: RateTable | null | undefined
  debts?: Debt[]
  includeDebts?: boolean
  scope?: (accts: Account[]) => Account[]
  /** getCreditStatus by card name, when the caller already has it. */
  creditStatus?: Record<string, CreditFigures>
}): NetWorthBreakdown {
  const all = scope ? scope(accounts ?? []) : (accounts ?? [])
  const piles: Record<Bucket, Account[]> = { spending: [], savings: [], invested: [], credit: [], loan: [] }
  for (const a of all) piles[bucketOf(a)].push(a)

  const missing = new Set<string>()
  const take = (r: { total: number; missing: string[] }): number => {
    r.missing.forEach(c => missing.add(c))
    return r.total
  }

  const spending = take(sumInBase(piles.spending, view, rates))
  const savings = take(sumInBase(piles.savings, view, rates))
  const invested = take(sumInBase(piles.invested, view, rates))
  const credit = take(
    sumInBase(piles.credit, view, rates, a =>
      /* Signed: an overpaid card holds a credit, which is money you have. */
      ((st: CreditFigures) => st.signedBalance ?? st.currentBalance ?? 0)(
        creditStatus?.[a.name] ?? getCreditStatus(a, transactions ?? []),
      ),
    ),
  )
  // Owed, as a positive figure. Unclamped: a loan paid past zero is money back.
  const loans = take(sumInBase(piles.loan, view, rates, a => -(a.balance ?? 0)))

  let owedToYou = 0
  let youOwe = 0
  const debtsCount = !!includeDebts && (!scope || String(view).toUpperCase() === String(ledger).toUpperCase())
  if (debtsCount && (debts ?? []).length) {
    const t = peopleTotals(byPerson(debts))
    const a = convert(t.owedToYou, ledger, view, rates)
    const b = convert(t.youOwe, ledger, view, rates)
    if (a == null || b == null) missing.add(String(ledger).toUpperCase())
    else {
      owedToYou = a
      youOwe = b
    }
  }

  const total = spending + savings + invested - credit - loans + owedToYou - youOwe
  return {
    spending,
    savings,
    invested,
    credit,
    loans,
    owedToYou,
    youOwe,
    people: owedToYou - youOwe,
    /** What you could spend today: cash, wallets and banks, less the cards. */
    liquid: spending + savings - credit,
    total,
    missing: [...missing].sort(),
    has: {
      invested: piles.invested.length > 0,
      loans: piles.loan.length > 0,
      people: debtsCount && (owedToYou > 0.005 || youOwe > 0.005),
    },
  }
}

/**
 * Today's net worth in the ledger's currency, the way the wallet reads it.
 *
 * One definition for every place that draws net worth over time - the
 * Insights chart and the monthly recap walk back from this same figure, so
 * the right-hand end of one is the last day of the other. Pure, so a recap
 * can be built outside a component too (the Wrapped card's share button).
 */
export function netWorthNow(
  accounts: Account[] | null | undefined,
  transactions: Transaction[] | null | undefined,
  base: string,
  rates: RateTable | null | undefined,
  opts: { debts?: Debt[]; includeDebts?: boolean } = {},
): number {
  return netWorthBreakdown({
    accounts,
    transactions,
    view: base,
    ledger: base,
    rates,
    debts: opts.debts ?? [],
    includeDebts: !!opts.includeDebts,
  }).total
}

/**
 * Whether "Count debts" is on. Stored in meta as `netWorthDebts`; a missing
 * row means on, which is the default.
 */
export const debtsCountFrom = (row: { value?: unknown } | null | undefined): boolean => row?.value !== false
