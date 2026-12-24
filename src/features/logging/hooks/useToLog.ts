import { useMemo, useState } from 'react'

import { listOf, needsLook } from '@/features/logging/lib/toLog/list'
import { useTable } from '@/shared/hooks/useTable'

import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { Fix, Fixes, ListItem } from '@/features/logging/lib/toLog/list'

/**
 * A list being gone through (components/toLog/ToLogSheet.tsx): what has been
 * changed in it, the day and the account for the ones that give none, and
 * which one is open.
 *
 * It starts clean every time the sheet opens. The order is settled then too -
 * what needs a look first, the rest as they were written - and stays put, so
 * nothing moves out from under a thumb when a line is put right or smart
 * logging answers.
 */
export function useToLog(open: boolean, read: ToLog[], startDay: string) {
  const txs = useTable('transactions', [])
  const trips = useTable('trips')
  const [fixes, setFixes] = useState<Fixes>({})
  const [day, setDay] = useState(startDay)
  const [account, setAccount] = useState<string | null>(null)
  const [at, setAt] = useState<string | null>(null)
  const [first, setFirst] = useState<ReadonlySet<number>>(new Set())

  const [wasOpen, setWasOpen] = useState(false)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) {
      setFixes({})
      setDay(startDay)
      setAccount(null)
      setAt(null)
      const now = listOf(read, {}, { day: startDay, account: null, trips }, txs ?? [])
      setFirst(new Set(now.filter(needsLook).map(i => i.entry.line)))
    }
  }

  const items = useMemo<ListItem[]>(() => {
    const all = listOf(read, fixes, { day, account, trips }, txs ?? [])
    const rank = (i: ListItem) => (first.has(i.entry.line) ? 0 : 1)
    return all.sort((a, b) => rank(a) - rank(b))
  }, [read, fixes, day, account, trips, txs, first])

  const index = at === null ? -1 : items.findIndex(i => i.entry.key === at)
  return {
    items,
    day,
    setDay,
    account,
    setAccount,
    trips,
    /** The one that is open, and where it is in the list; null and -1 on the list itself. */
    one: index < 0 ? null : items[index],
    index,
    show: setAt,
    /** On to the next one, or back to the list from the last. */
    next: () => setAt(items[index + 1]?.entry.key ?? null),
    fix: (key: string, change: Fix) => setFixes(was => ({ ...was, [key]: { ...was[key], ...change } })),
  }
}
