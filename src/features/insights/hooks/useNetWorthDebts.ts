import db from '@/db/db'
import { debtsCountFrom } from '@/features/insights/lib/netWorth'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { Debt } from '@/types'

/* One empty list, not a new one each render: the memos downstream (Home's
   breakdown, the Accounts summary, useNetWorthNow) key on this identity. */
const NONE: Debt[] = []

/**
 * Whether money between you and other people counts toward net worth, and
 * the debts to count when it does.
 *
 * The switch is Preferences › "Count debts", stored in meta as
 * `netWorthDebts`; it is on unless you turned it off. Every screen that shows
 * net worth reads it through here, so turning it off changes them all at once.
 *
 * `ready` is false until both reads land. A figure drawn before then would
 * jump by whatever is owed a frame later.
 *
 * Archived people are counted. Archiving files a person away on the Debts
 * page; it does not forgive what they owe, and leaving their rows out here
 * would also strand their settlements in the net-worth history.
 */
export default function useNetWorthDebts(): { include: boolean; debts: Debt[]; ready: boolean } {
  const pref = useLiveQuery(async () => (await db.meta.get('netWorthDebts')) ?? null, [], undefined)
  const debts = useLiveQuery(() => db.debts.toArray(), [], undefined)
  const include = debtsCountFrom(pref)
  return {
    include,
    debts: include ? (debts ?? NONE) : NONE,
    ready: pref !== undefined && debts !== undefined,
  }
}
