import db from '@/db/db'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { MetaRow } from '@/types'

/** Every table and setting Home reads, live. */
export default function useHomeLedger() {
  const accounts = useLiveQuery(() => db.accounts.toArray())
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])
  const debts = useLiveQuery(() => db.debts.toArray(), [], [])
  const recurring = useLiveQuery(() => db.recurring.toArray(), [], [])
  const txAll = useLiveQuery(() => db.transactions.toArray())
  /* `?? null`: a person who never set a name has no row, and get() resolves
     to undefined for it - the same value as "still loading", so the greeting
     waited, invisible, for ever. null is "loaded, and there is none". */
  const userMeta = useLiveQuery(
    async (): Promise<MetaRow<string> | null> =>
      ((await db.meta.get('displayName')) as MetaRow<string> | undefined) ?? null,
  )
  const templates = useLiveQuery(() => db.templates.toArray(), [], [])
  // Only the quick-action badge needs these. A goal's progress is derived from
  // real account balances, so "is it funded?" cannot be read off the row - it
  // has to go through the allocator, the same one the Goals page uses.
  const goalRows = useLiveQuery(() => db.goals.toArray(), [], [])
  const wishRows = useLiveQuery(() => db.wishes.toArray(), [], [])
  // The default a category with no opinion of its own carries by (features/budget/lib/rollover.ts); undefined until read.
  const rolloverDefault = useLiveQuery(async () => !!(await db.meta.get('budgetRollover'))?.value, [], undefined)
  /* 'converted' or 'separated' - set in Settings, and only offered to a
     ledger that holds more than one currency. See useWalletCurrency. */
  const netWorthMode = useLiveQuery(
    async () => (await db.meta.get('netWorthMode'))?.value ?? 'converted',
    [],
    'converted',
  )

  return {
    accounts,
    categories,
    debts,
    recurring,
    txAll,
    userMeta,
    templates,
    goalRows,
    wishRows,
    rolloverDefault,
    netWorthMode,
  }
}
