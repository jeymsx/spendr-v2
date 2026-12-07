import db from '@/db/db'
import { getCreditStatus } from '@/features/accounts/lib/creditCycle'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { Account } from '@/types'

/**
 * Returns a map of { [accountName]: availableCredit } for all credit accounts.
 * The arithmetic lives in getCreditStatus so every screen agrees on it.
 */
export function useCreditAvailMap(accounts?: Account[]) {
  return useLiveQuery(async () => {
    const map: Record<string, number> = {}
    const creditAccts = (accounts ?? []).filter(a => a.type === 'credit')
    if (!creditAccts.length) return map

    const allTxs = await db.transactions.toArray()
    for (const acct of creditAccts) {
      map[acct.name] = getCreditStatus(acct, allTxs).availableCredit
    }
    return map
  }, [accounts])
}
