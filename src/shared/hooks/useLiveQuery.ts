import { liveQuery } from 'dexie'
import { useEffect, useState, type DependencyList } from 'react'

/**
 * Reactive wrapper around Dexie's liveQuery.
 * Re-runs the querier whenever any IndexedDB table it reads changes.
 *
 * @param querier        Async function that reads from db
 * @param deps           Re-subscribe when these change (like useEffect deps)
 * @param defaultResult  Value returned before the first result arrives
 */
export function useLiveQuery<T>(
  querier: () => Promise<T> | T,
  deps: DependencyList = [],
  defaultResult: T | undefined = undefined,
): T | undefined {
  const [result, setResult] = useState<T | undefined>(defaultResult)
  const [error, setError] = useState<unknown>(null)

  useEffect(() => {
    // This IS the subscription. A live query pushes values in from
    // outside React, and the only way to render them is to put them in
    // state - there is nothing here to derive during render.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setError(null)

    const subscription = liveQuery(querier).subscribe({
      next: value => setResult(value),
      error: err => setError(err),
    })

    return () => subscription.unsubscribe()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps)

  if (error) throw error
  return result
}
