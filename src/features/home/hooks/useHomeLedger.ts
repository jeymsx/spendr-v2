import { useMeta, useMetaRow, useRollover, useTable } from '@/shared/hooks/useTable'

/** Every table and setting Home reads, live. */
export default function useHomeLedger() {
  const accounts = useTable('accounts')
  const categories = useTable('categories', [])
  const debts = useTable('debts', [])
  const recurring = useTable('recurring', [])
  const txAll = useTable('transactions')
  /* `?? null`: a person who never set a name has no row, and get() resolves
     to undefined for it - the same value as "still loading", so the greeting
     waited, invisible, for ever. null is "loaded, and there is none". */
  const userMeta = useMetaRow<string>('displayName')
  const templates = useTable('templates', [])
  // Only the quick-action badge needs these. A goal's progress is derived from
  // real account balances, so "is it funded?" cannot be read off the row - it
  // has to go through the allocator, the same one the Goals page uses.
  const goalRows = useTable('goals', [])
  const wishRows = useTable('wishes', [])
  // The default a category with no opinion of its own carries by (features/budget/lib/rollover.ts); undefined until read.
  const rolloverDefault = useRollover()
  /* 'converted' or 'separated' - set in Settings, and only offered to a
     ledger that holds more than one currency. See useWalletCurrency. */
  const netWorthMode = useMeta('netWorthMode') ?? 'converted'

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
