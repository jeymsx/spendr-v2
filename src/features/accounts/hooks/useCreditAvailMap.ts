import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { useTables } from '@/shared/hooks/useTable'

import type { Account } from '@/types'

/**
 * Returns a map of { [accountName]: availableCredit } for all credit accounts.
 * The arithmetic lives in getCreditStatus so every screen agrees on it.
 */
export function useCreditAvailMap(accounts?: Account[]) {
  return useTables(
    ['transactions'],
    allTxs => {
      const map: Record<string, number> = {}
      for (const acct of accounts ?? [])
        if (acct.type === 'credit') map[acct.name] = getCreditStatus(acct, allTxs).availableCredit
      return map
    },
    [accounts],
  )
}
