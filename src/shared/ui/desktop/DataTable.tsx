import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'

import { CHECK_WIDTH, fitColumns } from './fitColumns'
import { IArrowDown, IArrowUp } from './Icons'

/**
 * The desktop's table: 40px rows, a sticky header, sortable columns, row
 * selection, a highlighted open row, and the keyboard.
 *
 * The page owns the order: it sorts (sortRows below helps) and may put group
 * rows in the list - `{__group: true, key, label, right}` - for a day
 * heading or an account kind. The table draws what it is given, and says in
 * the header which column the page sorted by.
 *
 * Columns keep the widths they are given and the one without a width shares
 * the rest, whatever is in the cells: a long name ends in an ellipsis rather
 * than widening the table past its panel. When that leaves too little for the
 * name, the columns marked `optional` step out (fitColumns.ts), by the room
 * the table has rather than the window's, since a page may put panels beside it.
 *
 * An amount is the exception: it is never cut and never on two lines. A
 * number's column is at least as wide as the longest one showing in it, footer
 * included, and the column that shares gives up the room.
 *
 * Long lists render in steps of `pageSize` as the end scrolls into view, so
 * a ledger of thousands opens at once.
 *
 * Keyboard: Up and Down move between rows, Enter opens one, Space or X
 * selects it (when the table selects), Escape clears the selection. Shift
 * and a click selects a run of rows.
 */
export interface Column<T> {
  key: string
  header?: React.ReactNode
  width?: number | string
  align?: 'left' | 'right' | 'center'
  sortable?: boolean
  render: (row: T) => React.ReactNode
  className?: string
  title?: string
  /** Steps out when the table has too little room, the leftmost first; 'last' goes after the others. */
  optional?: boolean | 'last'
}

/** A heading row the page puts in the list: a day, an account kind. */
export interface GroupRow {
  __group: true
  key: string
  label: React.ReactNode
  right?: React.ReactNode
}

export type SortDir = 'asc' | 'desc'
export interface SortState {
  key: string
  dir: SortDir
}

export type RowKey = string | number

export interface DataTableProps<T> {
  columns: Column<T>[]
  rows: Array<T | GroupRow>
  rowKey: (row: T) => RowKey
  sort?: SortState | null
  onSort?: (key: string) => void
  selected?: Set<RowKey>
  onSelectedChange?: (next: Set<RowKey>) => void
  onRowClick?: (row: T) => void
  activeKey?: RowKey | null
  empty?: React.ReactNode
  /** A row under the last. As a function, it is handed the columns showing, to line its cells up with. */
  footer?: React.ReactNode | ((showing: Column<T>[]) => React.ReactNode)
  pageSize?: number
  stickyTop?: number
  label?: string
  rowClassName?: (row: T) => string
  resetKey?: string
}

/** A heading row, not one of the page's data rows. */
function isGroup<T>(r: T | GroupRow): r is GroupRow {
  return !!(r as Partial<GroupRow>).__group
}

export default function DataTable<T>({
  columns: allColumns,
  rows,
  rowKey,
  sort = null,
  onSort,
  selected,
  onSelectedChange,
  onRowClick,
  activeKey = null,
  empty = null,
  footer = null,
  pageSize = 150,
  stickyTop = 0,
  label,
  rowClassName,
  resetKey,
}: DataTableProps<T>) {
  const selectable = !!onSelectedChange
  const [limit, setLimit] = useState(pageSize)
  const [seenReset, setSeenReset] = useState(resetKey)
  if (resetKey !== seenReset) {
    setSeenReset(resetKey)
    setLimit(pageSize)
  }
  const sentinel = useRef<HTMLTableRowElement | null>(null)
  const bodyRef = useRef<HTMLTableSectionElement | null>(null)
  const tableRef = useRef<HTMLTableElement | null>(null)

  /* The room is the box's around the table, not the table's own: a table
     whose columns do not fit is wider than the box it is in. Measured before
     the first paint, so no column is seen leaving. */
  const [room, setRoom] = useState(0)
  useLayoutEffect(() => {
    const box = tableRef.current?.parentElement
    if (!box) return
    const measure = () => setRoom(box.clientWidth)
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(box)
    return () => ro.disconnect()
  }, [])
  /* What the longest number in each column needs, where that is more than the
     width the page gave it. Only ever wider while the table is up, so paging
     further down a list does not move the columns back and forth. */
  const [needs, setNeeds] = useState<Record<string, number>>({})
  const columns = useMemo(
    () =>
      fitColumns(
        allColumns.map(c =>
          typeof c.width === 'number' && needs[c.key] > c.width ? { ...c, width: needs[c.key] } : c,
        ),
        room,
        selectable,
      ),
    [allColumns, needs, room, selectable],
  )

  const shown = useMemo(() => {
    let n = 0
    const out: Array<T | GroupRow> = []
    for (const r of rows) {
      if (!isGroup(r)) {
        if (n >= limit) break
        n++
      }
      out.push(r)
    }
    return out
  }, [rows, limit])
  const dataRows = useMemo(() => rows.filter((r): r is T => !isGroup(r)), [rows])
  const more = dataRows.length > limit

  useEffect(() => {
    const el = sentinel.current
    if (!more || !el || typeof IntersectionObserver === 'undefined') return
    const io = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) setLimit(l => l + pageSize)
      },
      { root: el.closest('.d-page'), rootMargin: '0px 0px 600px 0px' },
    )
    io.observe(el)
    return () => io.disconnect()
  }, [more, pageSize, shown.length])

  // Before the first paint, so no column is seen widening.
  useLayoutEffect(() => {
    const table = tableRef.current
    if (!table) return
    const wider: Record<string, number> = {}
    for (const tr of table.querySelectorAll<HTMLTableRowElement>('tbody tr[data-row], tfoot tr')) {
      let at = selectable ? -1 : 0
      for (const td of tr.cells) {
        const c = columns[at]
        // A cell across several columns has room of its own.
        if (c?.align === 'right' && typeof c.width === 'number' && td.colSpan === 1 && td.scrollWidth > td.clientWidth)
          wider[c.key] = Math.max(wider[c.key] ?? 0, td.scrollWidth + 2)
        at += td.colSpan
      }
    }
    // The table is on screen by now and this is what it measured, not something to work out from props.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (Object.keys(wider).length) setNeeds(n => ({ ...n, ...wider }))
  }, [columns, shown, footer, selectable])

  const allKeys = useMemo(() => dataRows.map(rowKey), [dataRows, rowKey])
  const allOn = selectable && allKeys.length > 0 && allKeys.every(k => selected?.has(k))
  const someOn = selectable && !allOn && allKeys.some(k => selected?.has(k))

  /* Shift takes every row from the last one clicked to this one, and gives
     them all what this one is getting, as file managers and Gmail do. */
  const lastPicked = useRef<RowKey | null>(null)
  const toggle = (k: RowKey, range = false) => {
    if (!onSelectedChange) return
    const next = new Set(selected)
    const on = !next.has(k)
    const from = range && lastPicked.current != null ? allKeys.indexOf(lastPicked.current) : -1
    const to = allKeys.indexOf(k)
    const keys = from < 0 ? [k] : allKeys.slice(Math.min(from, to), Math.max(from, to) + 1)
    for (const key of keys) {
      if (on) next.add(key)
      else next.delete(key)
    }
    lastPicked.current = k
    onSelectedChange(next)
  }

  const onKey = (e: React.KeyboardEvent) => {
    const trs = [...(bodyRef.current?.querySelectorAll<HTMLElement>('tr[data-row]') ?? [])]
    const at = trs.indexOf(document.activeElement as HTMLElement)
    if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault()
      const next = at < 0 ? 0 : Math.max(0, Math.min(trs.length - 1, at + (e.key === 'ArrowDown' ? 1 : -1)))
      trs[next]?.focus()
      trs[next]?.scrollIntoView({ block: 'nearest' })
    } else if (e.key === 'Escape' && selectable && selected?.size) {
      e.preventDefault()
      onSelectedChange?.(new Set())
    }
  }

  const colCount = columns.length + (selectable ? 1 : 0)
  let dataIndex = 0

  return (
    <table ref={tableRef} className="d-table" aria-label={label} onKeyDown={onKey}>
      <colgroup>
        {selectable && <col style={{ width: CHECK_WIDTH }} />}
        {columns.map(c => (
          <col key={c.key} style={{ width: c.width }} />
        ))}
      </colgroup>
      <thead>
        <tr>
          {selectable && (
            <th style={{ top: stickyTop }}>
              <input
                type="checkbox"
                className="d-check"
                aria-label="Select all"
                checked={allOn}
                ref={el => {
                  if (el) el.indeterminate = someOn
                }}
                onChange={() => onSelectedChange?.(allOn ? new Set() : new Set(allKeys))}
              />
            </th>
          )}
          {columns.map(c => {
            const sorted = sort?.key === c.key
            const can = c.sortable && !!onSort
            return (
              <th
                key={c.key}
                style={{ top: stickyTop }}
                className={`${c.align === 'right' ? 'is-num' : ''} ${can ? 'is-sortable' : ''} ${sorted ? 'is-sorted' : ''} ${c.className ?? ''}`}
                aria-sort={sorted ? (sort?.dir === 'asc' ? 'ascending' : 'descending') : can ? 'none' : undefined}
                title={c.title}
              >
                {/* A button, so Tab reaches a sortable header and Enter or Space sorts by it. */}
                {can ? (
                  <button type="button" className="d-th-sort" onClick={() => onSort?.(c.key)}>
                    {c.header}
                    {sorted && (sort?.dir === 'asc' ? <IArrowUp size={12} /> : <IArrowDown size={12} />)}
                  </button>
                ) : (
                  <span className={`inline-flex items-center gap-1 ${c.align === 'right' ? 'flex-row-reverse' : ''}`}>
                    {c.header}
                    {sorted && (sort?.dir === 'asc' ? <IArrowUp size={12} /> : <IArrowDown size={12} />)}
                  </span>
                )}
              </th>
            )
          })}
        </tr>
      </thead>
      <tbody ref={bodyRef}>
        {shown.length === 0 && (
          <tr>
            <td colSpan={colCount} style={{ height: 'auto', padding: 0 }}>
              {empty}
            </td>
          </tr>
        )}
        {shown.map(r => {
          if (!isGroup(r)) dataIndex++
          if (isGroup(r)) {
            const g = r
            return (
              <tr key={`g-${g.key}`} className="d-group-row">
                <td colSpan={colCount}>
                  <span className="flex items-center justify-between gap-3">
                    <span>{g.label}</span>
                    {g.right && <span className="d-num font-medium">{g.right}</span>}
                  </span>
                </td>
              </tr>
            )
          }
          const row = r
          const k = rowKey(row)
          const on = selected?.has(k)
          return (
            <tr
              key={k}
              data-row
              // One row in the tab order (the first); the arrows move from there.
              tabIndex={dataIndex === 1 ? 0 : -1}
              aria-selected={selectable ? !!on : undefined}
              className={[
                onRowClick ? 'is-clickable' : '',
                on ? 'is-selected' : '',
                activeKey != null && activeKey === k ? 'is-active' : '',
                rowClassName?.(row) ?? '',
              ].join(' ')}
              onClick={e => {
                if (e.target instanceof HTMLElement && e.target.closest('input,button,a,[data-stop]')) return
                if (selectable && (e.metaKey || e.ctrlKey || e.shiftKey)) {
                  toggle(k, e.shiftKey)
                  return
                }
                // The end of a drag over the text, to copy it, is not a click on the row.
                const text = window.getSelection()
                if (text && !text.isCollapsed && e.currentTarget.contains(text.anchorNode)) return
                onRowClick?.(row)
              }}
              // Shift-click selects rows, not the text between them.
              onMouseDown={e => {
                if (selectable && e.shiftKey) e.preventDefault()
              }}
              onKeyDown={e => {
                // The keys of a button or a box in the row are its own.
                if (e.target !== e.currentTarget) return
                if (e.key === 'Enter' && onRowClick) {
                  e.preventDefault()
                  onRowClick(row)
                } else if ((e.key === ' ' || e.key.toLowerCase() === 'x') && selectable) {
                  e.preventDefault()
                  toggle(k)
                }
              }}
            >
              {selectable && (
                <td data-stop>
                  <input
                    type="checkbox"
                    className="d-check"
                    aria-label="Select row"
                    checked={!!on}
                    onChange={e => toggle(k, (e.nativeEvent as MouseEvent).shiftKey)}
                  />
                </td>
              )}
              {columns.map(c => (
                <td key={c.key} className={`${c.align === 'right' ? 'is-num' : ''} ${c.className ?? ''}`}>
                  {c.render(row)}
                </td>
              ))}
            </tr>
          )
        })}
        {more && (
          <tr ref={sentinel}>
            <td colSpan={colCount} className="d-cell-faint text-center text-12">
              Loading more…
            </td>
          </tr>
        )}
      </tbody>
      {footer && <tfoot>{typeof footer === 'function' ? footer(columns) : footer}</tfoot>}
    </table>
  )
}

/**
 * Rows in a column's order. `value` picks what to compare: a number, a
 * string (compared ignoring case), or a date string.
 */
export function sortRows<T>(rows: T[], value: (row: T) => unknown, dir: SortDir) {
  const m = dir === 'asc' ? 1 : -1
  return [...rows].sort((a, b) => {
    const x = value(a)
    const y = value(b)
    if (x == null && y == null) return 0
    if (x == null) return 1
    if (y == null) return -1
    if (typeof x === 'number' && typeof y === 'number') return (x - y) * m
    return String(x).localeCompare(String(y), undefined, { sensitivity: 'base', numeric: true }) * m
  })
}

/**
 * Clicking a sorted column flips it; another column starts descending for
 * numbers and dates (the biggest, the newest first) and ascending for names.
 */
export function nextSort(current: SortState, key: string, first: SortDir = 'desc'): SortState {
  if (current.key === key) return { key, dir: current.dir === 'asc' ? 'desc' : 'asc' }
  return { key, dir: first }
}
