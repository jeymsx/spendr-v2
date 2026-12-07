import { useCallback, useDeferredValue, useState } from 'react'

import { FILTER_KEY, savedFilters } from '@/features/transactions/lib/webTxTable'

import type { Filters } from '@/features/transactions/lib/webTxTable'

/**
 * The desktop table's search and filters. `?q=` sets the search (the command
 * palette sends it); the filters last the tab, in sessionStorage.
 */
export function useTxFilterState(params: URLSearchParams) {
  const [search, setSearch] = useState(() => params.get('q') ?? '')
  const [seenQ, setSeenQ] = useState(params.get('q'))
  if (params.get('q') !== seenQ) {
    setSeenQ(params.get('q'))
    setSearch(params.get('q') ?? '')
  }
  const q = useDeferredValue(search).trim().toLowerCase()

  const [filters, setFiltersState] = useState(savedFilters)
  const setFilters = useCallback((patch: Partial<Filters>) => {
    setFiltersState(f => {
      const next = { ...f, ...patch }
      try {
        sessionStorage.setItem(FILTER_KEY, JSON.stringify(next))
      } catch {
        /* storage off */
      }
      return next
    })
  }, [])

  return { search, setSearch, setSeenQ, q, filters, setFilters }
}
