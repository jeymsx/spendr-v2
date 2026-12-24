import { lazy, Suspense, useCallback, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import db from '@/db/db'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import Count from '@/shared/ui/Count'
import IconButton from '@/shared/ui/IconButton'

import { BellGlyph } from './NotificationIcon'

// The desktop's panel (features/notifications/components/desktop/NotificationsPopover.tsx): a phone never loads it.
const loadPopover = () => import('./desktop/NotificationsPopover')
const NotificationsPopover = lazy(loadPopover)
const onDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('web')

/**
 * The notifications entry point in the dashboard header.
 *
 * The same disc as Settings beside it, so the pair reads as one row. The
 * count is the only thing that differs, and it only appears when there is
 * something unread - capped at 9+, because past that the number stops being
 * information and starts being a reproach.
 *
 * It took the badges trophy's place. Badges are still one tap from Settings,
 * and a new one now arrives here as a notification, which is where news
 * belongs.
 *
 * On a computer it opens a panel under the bell instead of a page in place
 * of Home; the phone's tap is unchanged.
 */
export default function BellButton() {
  const navigate = useNavigate()
  // The default, 0, stands in until the first count arrives.
  const unread = useLiveQuery(() => db.notifications.where('read').equals(0).count(), [], 0)!
  const label = unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'
  const [desktop] = useState(onDesktop)
  const [open, setOpen] = useState(false)
  const close = useCallback(() => setOpen(false), [])

  return (
    <span className="relative inline-flex" data-bell>
      {desktop ? (
        <IconButton
          label={label}
          aria-haspopup="dialog"
          aria-expanded={open}
          onMouseEnter={loadPopover}
          onClick={() => setOpen(o => !o)}
        >
          <BellGlyph />
        </IconButton>
      ) : (
        <IconButton label={label} onClick={() => navigate('/notifications')}>
          <BellGlyph />
        </IconButton>
      )}
      {open && (
        <Suspense fallback={null}>
          <NotificationsPopover onClose={close} />
        </Suspense>
      )}
      <Count n={unread} className="absolute -top-0.5 -right-0.5" />
    </span>
  )
}
