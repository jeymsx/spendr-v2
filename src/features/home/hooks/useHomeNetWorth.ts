import { useMemo } from 'react'

import useNetWorthDebts from '@/features/insights/hooks/useNetWorthDebts'
import { netWorthBreakdown } from '@/features/insights/lib/netWorth'

import type { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import type { RateTable } from '@/shared/lib/money/fx'
import type { Account, Transaction } from '@/types'

export interface HomeNetWorthInput {
  accounts: Account[] | undefined
  txAll: Transaction[] | undefined
  shownCurrency: string
  baseCurrency: string
  rates: RateTable | null
  creditStmtMap: Record<string, ReturnType<typeof getCreditStatus>>
  separated: boolean
  inScope: (accts: Account[], code: string) => Account[]
  viewOptions: string[]
}

/**
 * The wallet's net worth and its piles, and in separated mode the other
 * currencies' totals.
 * @param input The ledger, the currency on display and how it is scoped.
 */
export default function useHomeNetWorth({
  accounts,
  txAll,
  shownCurrency,
  baseCurrency,
  rates,
  creditStmtMap,
  separated,
  inScope,
  viewOptions,
}: HomeNetWorthInput) {
  /* Net worth and its piles, from the one definition every screen uses -
     features/insights/lib/netWorth.ts. Investments, loans and (when Preferences says so) money
     between you and other people are in it; separated mode narrows it to the
     accounts held in the currency on display. */
  const nwDebts = useNetWorthDebts()
  const breakdown = useMemo(
    () =>
      netWorthBreakdown({
        accounts: accounts || [],
        transactions: txAll || [],
        view: shownCurrency,
        ledger: baseCurrency,
        rates,
        creditStatus: creditStmtMap,
        debts: nwDebts.debts,
        includeDebts: nwDebts.include,
        scope: separated ? (accts: Account[]) => inScope(accts, shownCurrency) : undefined,
      }),
    [
      accounts,
      txAll,
      shownCurrency,
      baseCurrency,
      rates,
      creditStmtMap,
      nwDebts.debts,
      nwDebts.include,
      separated,
      inScope,
    ],
  )

  /* The OTHER currencies' net worth, at face value, for the lines under the
     headline. Only in separated mode, and only the ones not currently on
     display - the big figure is already saying that one. */
  const otherTotals = useMemo(() => {
    if (!separated) return []
    return viewOptions
      .filter(code => code !== shownCurrency)
      .map(code => ({
        code,
        total: netWorthBreakdown({
          accounts: accounts || [],
          transactions: txAll || [],
          view: code,
          ledger: baseCurrency,
          rates,
          creditStatus: creditStmtMap,
          debts: nwDebts.debts,
          includeDebts: nwDebts.include,
          scope: (accts: Account[]) => accts.filter(a => (a.currency || baseCurrency) === code),
        }).total,
      }))
  }, [
    separated,
    accounts,
    txAll,
    viewOptions,
    shownCurrency,
    baseCurrency,
    rates,
    creditStmtMap,
    nwDebts.debts,
    nwDebts.include,
  ])

  return { nwDebts, breakdown, otherTotals }
}
