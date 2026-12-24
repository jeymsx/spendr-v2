import db from '@/db/db'

import type { Account } from '@/types'

/**
 * Count an account as one you spend from: the same answer as "Counts as,
 * Spending" on its own form, given from where it matters.
 */
export async function countAsSpending(account: Account): Promise<void> {
  if (account.id == null) return
  await db.accounts.update(account.id, { role: 'spending', updatedAt: new Date().toISOString() })
}
