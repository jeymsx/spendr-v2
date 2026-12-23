import { useEffect, useMemo, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { markRead } from '@/db/notifications'
import { GoalRing } from '@/features/goals/components/Shared'
import NotificationIcon from '@/features/notifications/components/NotificationIcon'
import { newestLines } from '@/features/notifications/lib/dayLines'
import { groupByDay, timeOf } from '@/features/notifications/lib/notifications'
import useGettingStarted from '@/features/onboarding/hooks/useGettingStarted'
import WhatsNewModal from '@/features/settings/components/WhatsNewModal'
import { IconChevronRight } from '@/shared/components/Icons'
import { useEscape } from '@/shared/hooks/useEscape'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { NotificationRow } from '@/types'

/** How many lines of the newest it shows; "See all" opens the rest. */
const SHOWN = 12
/** How many it reads to fill them: a day's badges and milestones share a line. */
const READ = 60
/** As on the Notifications page: unread rows keep their dot this long before they are marked read. */
const MARK_READ_AFTER_MS = 1200

/**
 * The bell's notifications on a computer: the newest dozen, laid out as the
 * Notifications page lays them out (a day's heading, a tile, a title and its
 * sentence) and read the same way: the ones unread on opening keep their dot
 * while it is open, and are marked read after a moment or on closing. "See
 * all" goes to the page. The arrow keys move between its rows.
 *
 * The top bar shows it in a ui/Popover (portalled, placed, focus handled);
 * `onWhatsNew` is how the release notes row asks its owner to open them,
 * since they are a modal of their own rather than something in the panel.
 */
export interface NotificationsPanelProps {
  onClose: () => void
  onWhatsNew: () => void
}

export function NotificationsPanel({ onClose, onWhatsNew }: NotificationsPanelProps) {
  const navigate = useNavigate()
  const gettingStarted = useGettingStarted()
  const rows = useLiveQuery(() => db.notifications.orderBy('at').reverse().limit(READ).toArray(), [], undefined)
  // Never undefined: it starts at its default of 0.
  const total = useLiveQuery(() => db.notifications.count(), [], 0) ?? 0

  // The ids unread on opening, read once before anything is marked (see Notifications.tsx).
  const [newIds, setNewIds] = useState<Set<string>>(new Set())
  useEffect(() => {
    let live = true
    let timer = 0
    let seen: string[] = []
    const mark = () => {
      clearTimeout(timer)
      if (seen.length) markRead(seen).catch(() => {})
      seen = []
    }
    db.notifications
      .where('read')
      .equals(0)
      .primaryKeys()
      .then(keys => {
        if (!live) return
        seen = keys as string[]
        setNewIds(new Set(seen))
        timer = window.setTimeout(mark, MARK_READ_AFTER_MS)
      })
    return () => {
      live = false
      mark()
    }
  }, [])

  const groups = useMemo(() => newestLines(groupByDay(rows ?? [], new Date()), SHOWN), [rows])

  const open = (n: NotificationRow) => {
    if (n.kind === 'whats-new') {
      onWhatsNew()
      return
    }
    onClose()
    if (n.url) navigate(n.url)
  }

  // Up and down walk the panel's buttons, as a list of rows should.
  const onKey = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
    const items: HTMLElement[] = [...e.currentTarget.querySelectorAll('button')]
    if (!items.length) return
    e.preventDefault()
    const at = items.indexOf(document.activeElement as HTMLElement)
    const next = e.key === 'ArrowDown' ? (at + 1) % items.length : at <= 0 ? items.length - 1 : at - 1
    items[next].focus()
    items[next].scrollIntoView({ block: 'nearest' })
  }

  return (
    <div className="flex flex-col text-left" onKeyDown={onKey}>
      <div className="flex items-center justify-between gap-3 px-4 pt-3.5 pb-2.5">
        <h2 className="text-15 font-semibold text-[var(--d-text)]">Notifications</h2>
        {total > 0 && (
          <button
            type="button"
            onClick={() => {
              onClose()
              navigate('/notifications')
            }}
            className="d-link text-13 rounded-md outline-none focus-visible:shadow-[var(--d-ring)]"
          >
            See all{total > SHOWN ? ` ${total}` : ''}
          </button>
        )}
      </div>
      <div className="d-divider" />

      {/* Getting started, pinned above the news while it is unfinished
          (features/onboarding/lib/gettingStarted.ts). In full on the Notifications page, so this goes there. */}
      {gettingStarted.on && !gettingStarted.complete && (
        <div className="px-1.5 pt-1.5">
          <button
            type="button"
            onClick={() => {
              onClose()
              navigate('/notifications')
            }}
            className="w-full flex items-center gap-3 px-2.5 py-2.5 rounded-[14px] text-left bg-[var(--d-selected)]
              hover:bg-[var(--d-hover)] focus-visible:bg-[var(--d-hover)] outline-none transition-colors duration-instant"
          >
            <GoalRing pct={(gettingStarted.doneCount / gettingStarted.total) * 100} size={40} stroke={4}>
              <span className="text-10 font-bold tabular-nums text-[var(--d-text)]">
                {gettingStarted.doneCount}/{gettingStarted.total}
              </span>
            </GoalRing>
            <span className="flex-1 min-w-0">
              <span className="block text-13 font-semibold text-[var(--d-text)]">Getting started</span>
              <span className="block mt-0.5 text-12 text-[var(--d-text-3)] truncate">
                {gettingStarted.next
                  ? `Next: ${gettingStarted.next.title}`
                  : `${gettingStarted.doneCount} of ${gettingStarted.total} done`}
              </span>
            </span>
            <span className="text-[var(--d-text-3)] shrink-0">
              <IconChevronRight size={16} />
            </span>
          </button>
        </div>
      )}

      <div className="overflow-y-auto overscroll-contain max-h-[min(540px,70vh)] pb-1.5">
        {rows && rows.length === 0 && (
          <div className="px-6 py-10 text-center">
            <p className="text-13 font-semibold text-[var(--d-text)]">You&rsquo;re all caught up</p>
            <p className="mt-1 text-12 text-[var(--d-text-3)] text-balance">
              Bills, budget alerts and badges show up here.
            </p>
          </div>
        )}
        {groups.map(g => (
          <section key={g.heading} aria-label={g.heading}>
            <h3 className="px-4 pt-3 pb-1 text-11 font-semibold text-[var(--d-text-3)]">{g.heading}</h3>
            <ul className="px-1.5">
              {g.lines.map(n => {
                const isNew = n.ids.some(id => newIds.has(id))
                return (
                  <li key={n.id}>
                    <button
                      type="button"
                      onClick={() => open(n)}
                      className="w-full flex items-start gap-3 px-2.5 py-2.5 rounded-[14px] text-left
                        hover:bg-[var(--d-hover)] focus-visible:bg-[var(--d-hover)] outline-none transition-colors duration-instant"
                    >
                      <NotificationIcon kind={n.kind} />
                      <span className={`flex-1 min-w-0 ${n.body ? 'pt-0.5' : 'self-center'}`}>
                        <span className="flex items-start justify-between gap-3">
                          <span
                            className={`min-w-0 break-words text-13 leading-snug text-[var(--d-text)] ${isNew ? 'font-semibold' : 'font-medium'}`}
                          >
                            {n.title}
                          </span>
                          <span className="shrink-0 flex items-center gap-1.5 h-[18px] text-10 text-[var(--d-text-3)] tabular-nums">
                            {isNew && <span className="w-2 h-2 rounded-full bg-[var(--d-accent)]" aria-hidden="true" />}
                            {timeOf(n.at)}
                          </span>
                        </span>
                        {n.body && (
                          <span className="block mt-0.5 text-12 leading-snug text-[var(--d-text-3)] break-words line-clamp-2">
                            {n.body}
                          </span>
                        )}
                      </span>
                      {isNew && <span className="sr-only">New</span>}
                    </button>
                  </li>
                )
              })}
            </ul>
          </section>
        ))}
      </div>
    </div>
  )
}

/**
 * The same panel standing on its own, for the phone's bell when a computer
 * shows a phone page (features/notifications/components/BellButton.tsx): dropped from the bell's
 * wrapper, closed on Escape and on a click outside it - the bell's own click
 * toggles it, so that is not outside (`data-bell`) - and handing the focus
 * back to the bell as it closes. The top bar's bell uses NotificationsPanel
 * in a ui/Popover instead.
 */
export interface NotificationsPopoverProps {
  onClose: () => void
}

export default function NotificationsPopover({ onClose }: NotificationsPopoverProps) {
  const panel = useRef<HTMLDivElement | null>(null)
  const [whatsNew, setWhatsNew] = useState(false)

  useEffect(() => {
    if (whatsNew) return
    const before = document.activeElement as HTMLElement | null
    panel.current?.focus({ preventScroll: true })
    const onDown = (e: MouseEvent) => {
      const t = e.target as Element
      if (panel.current?.contains(t) || t.closest?.('[data-bell]')) return
      onClose()
    }
    document.addEventListener('mousedown', onDown)
    return () => {
      document.removeEventListener('mousedown', onDown)
      const at = document.activeElement
      if (before?.isConnected && (!at || at === document.body)) before.focus({ preventScroll: true })
    }
  }, [whatsNew, onClose])
  useEscape(
    e => {
      e.preventDefault()
      onClose()
    },
    { enabled: !whatsNew, target: 'document' },
  )

  if (whatsNew) return <WhatsNewModal onClose={onClose} />

  return (
    <div
      ref={panel}
      role="dialog"
      aria-label="Notifications"
      tabIndex={-1}
      data-side="bottom"
      data-align="end"
      className="d-pop absolute right-0 top-full mt-2 z-50 w-[380px] outline-none"
    >
      <NotificationsPanel onClose={onClose} onWhatsNew={() => setWhatsNew(true)} />
    </div>
  )
}
