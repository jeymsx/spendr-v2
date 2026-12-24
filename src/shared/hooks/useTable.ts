import { useCallback, useMemo, useState, useSyncExternalStore, type DependencyList } from 'react'

import db from '@/db/db'
import { held, heldRow, isHeld, onHeld } from '@/db/held'

import { useLiveQuery } from './useLiveQuery'

import type { RowOf, TableName } from '@/db/held'
import type { MetaRow } from '@/types'

/**
 * A whole table, live.
 *
 * It is there on the first render, because the app reads the tables before it
 * draws anything (db/held.ts): a page never draws itself empty, or as a grey
 * skeleton, and then again with what is in it. `before` is for the one case
 * left, a database so slow that the first screen went ahead without it.
 *
 * The rows are shared with everything else that reads the table, so copy
 * before sorting: `[...rows].sort()`.
 */
export function useTable<K extends TableName>(name: K, before?: RowOf<K>[]): RowOf<K>[] | undefined
export function useTable<K extends TableName>(name: K, before: null): RowOf<K>[] | null | undefined
export function useTable<K extends TableName>(name: K, before?: RowOf<K>[] | null) {
  const listen = useCallback((fn: () => void) => onHeld(name, fn), [name])
  const rows = useSyncExternalStore(listen, () => held(name))
  const kept = useSyncExternalStore(listen, () => isHeld(name))
  // Asked for here only when the app is not keeping it: in a test, or after a read that failed.
  const own = useLiveQuery<RowOf<K>[] | null>(
    () => (kept ? (before ?? null) : (db[name].toArray() as unknown as Promise<RowOf<K>[]>)),
    [name, kept],
    before,
  )
  return rows ?? (kept ? (before ?? undefined) : own)
}

/**
 * Something worked out from whole tables, on the first render when they are in
 * hand. `before` is what it is until they are.
 */
export function useTables<const K extends TableName[], R, B = undefined>(
  names: K,
  work: (...rows: { [I in keyof K]: RowOf<K[I]>[] }) => R,
  deps: DependencyList = [],
  before?: B,
): R | B {
  // The names are written out where this is called, so there are always as many.
  // eslint-disable-next-line react-hooks/rules-of-hooks
  const tables = names.map(n => useTable(n))
  return useMemo(
    () => (tables.every(Boolean) ? work(...(tables as { [I in keyof K]: RowOf<K[I]>[] })) : (before as B)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [...tables, ...deps],
  )
}

/**
 * One row of a table, by its id: undefined before it is known, null when
 * there is none, which a page has to tell apart to say that it is gone. Asked
 * of the database itself and only started from what is held, so a form filled
 * from it never begins with an older copy.
 */
export function useRow<K extends TableName>(name: K, id: number | null | undefined): RowOf<K> | null | undefined {
  // Not a number for a link that was typed wrong: the database throws at one.
  const real = typeof id === 'number' && Number.isFinite(id)
  const [first] = useState(() => (real ? heldRow(name, id) : undefined))
  return useLiveQuery<RowOf<K> | null>(
    async () => (real ? (((await db[name].get(id as never)) as RowOf<K> | undefined) ?? null) : null),
    [name, id],
    first,
  )
}

/** One setting's row: undefined before it is known, null when it was never set. */
export function useMetaRow<T = unknown>(key: string): MetaRow<T> | null | undefined {
  const meta = useTable('meta')
  return useMemo(() => meta && ((meta.find(m => m.key === key) as MetaRow<T> | undefined) ?? null), [meta, key])
}

/** One setting: undefined before it is known, null when it was never set. */
export function useMeta<T = unknown>(key: string): T | null | undefined {
  const row = useMetaRow<T>(key)
  return row === undefined ? undefined : (row?.value ?? null)
}

/** Whether budgets carry over what was left: undefined before it is known. */
export function useRollover(): boolean | undefined {
  const on = useMeta<boolean>('budgetRollover')
  return on === undefined ? undefined : !!on
}

const sorted = new WeakMap<object, Map<string, unknown[]>>()
/**
 * The newest first, as the database's own index gives them: by `field`, then
 * by id, leaving out any row without one. Worked out once however many ask.
 */
export function newestFirst<T extends { id?: number | string }>(rows: T[], field: keyof T & string): T[] {
  let done = sorted.get(rows)
  if (!done) sorted.set(rows, (done = new Map()))
  let list = done.get(field) as T[] | undefined
  if (!list) {
    const order = (a: unknown, b: unknown) =>
      (a as number) < (b as number) ? 1 : (a as number) > (b as number) ? -1 : 0
    list = rows
      .filter(r => r[field] !== undefined && r[field] !== null)
      .sort((a, b) => order(a[field], b[field]) || order(a.id, b.id))
    done.set(field, list)
  }
  return list
}
