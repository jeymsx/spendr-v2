import { useMemo, useState } from 'react'

import { amendEntries, unamend } from '@/db/txHelpers'
import { changesFor, findFixes } from '@/features/tidy/lib/fixes'
import { leaveThese, offerAgain, TIDY_LEFT_KEY } from '@/features/tidy/lib/tidyLeft'
import { entries } from '@/features/tidy/lib/tidyWords'
import { useMeta, useTables } from '@/shared/hooks/useTable'
import { useToast } from '@/shared/providers/ToastContext'

import type { Fix, Tidy } from '@/features/tidy/lib/fixes'

const NOTHING: Tidy = { fixes: [], more: 0 }
const tickOf = (fix: Fix, id: number) => `${fix.id}#${id}`

/** What Tidy entries lists, which of it is ticked, and the two things to do about it. */
export function useTidy() {
  const { showToast } = useToast()
  const left = useMeta<string[]>(TIDY_LEFT_KEY)
  const tidy = useTables(
    ['transactions', 'categories', 'recurring', 'templates'],
    (transactions, categories, recurring, templates) =>
      left === undefined ? undefined : findFixes({ transactions, categories, recurring, templates, left: left ?? [] }),
    [left],
  )
  const { fixes, more } = tidy ?? NOTHING
  /* Only the ticks that are not as they came. What a fix comes with can change
     under it, and a tick the person never touched should follow. */
  const [turned, setTurned] = useState<ReadonlySet<string>>(new Set())
  const [busy, setBusy] = useState(false)

  const isOn = (fix: Fix, id: number) => fix.clear !== turned.has(tickOf(fix, id))
  /** true, false, or 'some' when only part of it is ticked. */
  const state = (fix: Fix) => {
    const n = fix.rows.filter(t => isOn(fix, t.id!)).length
    return n === fix.rows.length ? true : n ? ('some' as const) : false
  }
  const tick = (list: Fix[], on: boolean) =>
    setTurned(was => {
      const next = new Set(was)
      for (const fix of list)
        for (const t of fix.rows) {
          if (on === fix.clear) next.delete(tickOf(fix, t.id!))
          else next.add(tickOf(fix, t.id!))
        }
      return next
    })
  const toggle = (fix: Fix, id: number) => tick([{ ...fix, rows: fix.rows.filter(t => t.id === id) }], !isOn(fix, id))

  const changes = useMemo(
    () => changesFor(fixes, (fix, id) => fix.clear !== turned.has(tickOf(fix, id))),
    [fixes, turned],
  )

  /** Entries, not rows: one may have both its name and its category wrong. */
  const found = useMemo(() => new Set(fixes.flatMap(f => f.rows.map(t => t.id))).size, [fixes])

  async function apply() {
    if (!changes.length || busy) return
    setBusy(true)
    try {
      const before = await amendEntries(changes)
      showToast(`${entries(changes.length)} fixed`, 'success', {
        actionLabel: 'Undo',
        onAction: async () => {
          try {
            await unamend(before)
            showToast('Put back')
          } catch (e) {
            console.error('[tidy] undo failed:', e)
            showToast('Could not undo that. Try again.', 'error')
          }
        },
      })
    } catch (e) {
      console.error('[tidy] fixing failed:', e)
      showToast('Could not fix those. Try again.', 'error')
    } finally {
      setBusy(false)
    }
  }

  async function leave(fix: Fix) {
    try {
      await leaveThese(fix.leave)
      showToast(`${fix.name} left as it is`, 'success', {
        actionLabel: 'Undo',
        onAction: () => offerAgain(fix.leave).catch(e => console.error('[tidy] undo failed:', e)),
      })
    } catch (e) {
      console.error('[tidy] leaving failed:', e)
      showToast('Could not save that. Try again.', 'error')
    }
  }

  return { ready: !!tidy, fixes, more, found, count: changes.length, busy, isOn, state, tick, toggle, apply, leave }
}
