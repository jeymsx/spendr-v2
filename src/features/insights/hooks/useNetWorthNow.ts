import { useMemo } from 'react'

import { netWorthNow } from '@/features/insights/lib/netWorth'
import useRates from '@/shared/hooks/useRates'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'

import useNetWorthDebts from './useNetWorthDebts'

import type { Account, Transaction } from '@/types'

/**
 * Today's net worth in the ledger's currency - features/insights/lib/netWorth.ts, kept current
 * as the accounts, the ledger, the debts and the rates change. Null until
 * everything it needs has loaded.
 */
export default function useNetWorthNow(
  accounts: Account[] | undefined,
  transactions: Transaction[] | undefined,
): number | null {
  const base = useBaseCurrency()
  const { table: rates } = useRates()
  const { include, debts, ready } = useNetWorthDebts()
  return useMemo(() => {
    if (!accounts || !transactions || !ready) return null
    return netWorthNow(accounts, transactions, base, rates, { debts, includeDebts: include })
  }, [accounts, transactions, base, rates, debts, include, ready])
}
