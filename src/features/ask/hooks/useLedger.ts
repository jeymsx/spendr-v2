import { useMemo } from 'react'

import useLeftToSpend from '@/features/payday/hooks/useLeftToSpend'
import { useRollover, useTable } from '@/shared/hooks/useTable'

import type { Ledger } from '@/features/ask/lib/ledger'

/** Everything Ask Spendr answers from, kept current. Null until all of it has loaded. */
export function useLedger(): Omit<Ledger, 'now'> | null {
  const accounts = useTable('accounts')
  const transactions = useTable('transactions')
  const categories = useTable('categories')
  const recurring = useTable('recurring')
  const debts = useTable('debts')
  const goals = useTable('goals')
  const wishes = useTable('wishes')
  const trips = useTable('trips')
  const carryAll = useRollover()
  const left = useLeftToSpend()

  return useMemo(() => {
    if (!accounts || !transactions || !categories || !recurring || !debts || !goals || !wishes || !trips || !left)
      return null
    return { accounts, transactions, categories, recurring, debts, goals, wishes, trips, left, carryAll: !!carryAll }
  }, [accounts, transactions, categories, recurring, debts, goals, wishes, trips, left, carryAll])
}
