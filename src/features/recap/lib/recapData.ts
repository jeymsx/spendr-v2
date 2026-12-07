import db from '@/db/db'
import { debtsCountFrom, netWorthNow } from '@/features/insights/lib/netWorth'
import { isSpend } from '@/features/transactions/lib/flows'
import { spendingRows } from '@/features/transactions/lib/installments'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import { RATES_META_KEY } from '@/shared/lib/money/fx'
import { txBase } from '@/shared/lib/money/fxContext'
import { localMonthStartIso } from '@/shared/lib/txDate'

import { buildRecap, parseMonth } from './recap'
import { YEAR_PLAN_KEY, readYearPlan } from './yearPlan'

import type { YearPlan } from './yearPlanStore'
import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, BadgeRow, Category, Debt, MetaRow, Transaction } from '@/types'

/**
 * Where a recap's figures come from, once.
 *
 * The story page reads these live; the Wrapped card's share button reads
 * them once and draws the picture without opening the story. Both go through
 * the same two functions, so the picture shared from Home is the picture the
 * story would have saved.
 *
 * The rate table is read with the rest, not taken from useRates: that hook's
 * table is null until its own read answers, and a recap built in that gap -
 * and frozen, as the story freezes the month it opened on - would have
 * priced a dollar account at nothing.
 */

export interface RecapInputs {
  transactions: Transaction[]
  categories: Category[]
  accounts: Account[]
  badges: BadgeRow[]
  rollover: boolean
  /** the display name, trimmed; '' when there is none */
  name: string
  /** the cached exchange rates, if any */
  rates: RateTable | null
  debts: Debt[]
  /** Preferences › Count debts */
  includeDebts: boolean
  yearPlan: YearPlan | null
}

/** Every table a recap reads, in one go. */
export async function readRecapInputs(): Promise<RecapInputs> {
  const [transactions, categories, accounts, badges, rollover, name, rates, debts, debtPref, plan] = await Promise.all([
    db.transactions.toArray(),
    db.categories.toArray(),
    db.accounts.toArray(),
    db.badges.toArray(),
    db.meta.get('budgetRollover'),
    db.meta.get('displayName'),
    db.meta.get(RATES_META_KEY) as Promise<MetaRow<RateTable> | undefined>,
    db.debts.toArray(),
    db.meta.get('netWorthDebts'),
    db.meta.get(YEAR_PLAN_KEY),
  ])
  return {
    transactions,
    categories,
    accounts,
    badges,
    rollover: !!rollover?.value,
    name: String(name?.value ?? '').trim(),
    rates: rates?.value ?? null,
    debts,
    includeDebts: debtsCountFrom(debtPref),
    // The year's game plan, if one was taken: each month of its year ends on how it is going.
    yearPlan: readYearPlan(plan?.value),
  }
}

/**
 * The recap for `month`, from what readRecapInputs read.
 */
export function recapFrom(
  inputs: RecapInputs,
  { month, currency, now = new Date() }: { month: string; currency: string; now?: Date },
) {
  const debts = inputs.includeDebts ? (inputs.debts ?? []) : []
  return buildRecap({
    month,
    transactions: inputs.transactions,
    categories: inputs.categories,
    badges: inputs.badges,
    netWorthNow: netWorthNow(inputs.accounts, inputs.transactions, currency, inputs.rates, {
      debts,
      includeDebts: !!inputs.includeDebts,
    }),
    currency,
    globalRollover: inputs.rollover,
    now,
    debts,
    includeDebts: !!inputs.includeDebts,
  })
}

/**
 * The emoji of a month's biggest categories, most spent first - what the
 * Wrapped card decorates itself with. No amounts: the card sits on Home,
 * where balances may be hidden. `undefined` while it is being read.
 */
export function useMonthIcons(month: string | null | undefined, count = 3): string[] | undefined {
  return useLiveQuery(
    async (): Promise<string[]> => {
      if (!month) return []
      const { year, month: m } = parseMonth(month)
      const [rows, categories] = await Promise.all([
        db.transactions
          .where('date')
          .between(localMonthStartIso(year, m), localMonthStartIso(year, m + 1), true, false)
          .filter(isSpend)
          .toArray(),
        db.categories.toArray(),
      ])
      const icon = new Map<string | null | undefined, string | undefined>(categories.map(c => [c.name, c.icon]))
      const spent = new Map<string | null | undefined, number>()
      // A month's window: an installment plan read by its labels (features/transactions/lib/installments).
      for (const t of spendingRows(rows, { complete: false }))
        spent.set(t.category, (spent.get(t.category) ?? 0) + txBase(t))
      return [...spent]
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .map(([n]) => icon.get(n))
        .filter((x): x is string => Boolean(x))
        .slice(0, count)
    },
    [month, count],
    undefined,
  )
}
