import { useRef, useCallback, useEffect } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import { useKeyboardInset } from '@/shared/hooks/useKeyboardInset'
import { cx } from '@/shared/ui/cx'
import { anchorOf } from '@/shared/ui/Menu'
import { prefersReducedMotion } from '@/shared/ui/motion'
import { quietTaps, tapsQuiet } from '@/shared/ui/tapGuard'

import type { Hold } from '@/features/logging/lib/voice/talk'
import type { MenuAnchor } from '@/shared/ui/Menu'

/* ── SVG icon primitives ───────────────────────────────── */
interface TabIconProps {
  active: boolean
}

function IconHome({ active }: TabIconProps) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path
        d="M3 9.5L12 3l9 6.5V20a1 1 0 01-1 1H5a1 1 0 01-1-1V9.5z"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.12 : 0}
      />
      <polyline points="9 21 9 12 15 12 15 21" />
    </svg>
  )
}

function IconList({ active }: TabIconProps) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect
        x="3"
        y="4"
        width="18"
        height="16"
        rx="3"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.12 : 0}
      />
      <line x1="7" y1="9" x2="17" y2="9" />
      <line x1="7" y1="13" x2="14" y2="13" />
      <line x1="7" y1="17" x2="11" y2="17" />
    </svg>
  )
}

function IconChart({ active }: TabIconProps) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect
        x="3"
        y="14"
        width="4"
        height="7"
        rx="1"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.25 : 0}
      />
      <rect
        x="10"
        y="9"
        width="4"
        height="12"
        rx="1"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.25 : 0}
      />
      <rect
        x="17"
        y="4"
        width="4"
        height="17"
        rx="1"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.25 : 0}
      />
    </svg>
  )
}

function IconWallet({ active }: TabIconProps) {
  return (
    <svg
      width="22"
      height="22"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={active ? 2.2 : 1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect
        x="2"
        y="6"
        width="20"
        height="14"
        rx="2"
        fill={active ? 'currentColor' : 'none'}
        fillOpacity={active ? 0.12 : 0}
      />
      <path d="M2 10h20" />
      <path d="M6 6V4a1 1 0 011-1h10a1 1 0 011 1v2" />
      <circle cx="17" cy="15" r="1" fill="currentColor" stroke="none" />
    </svg>
  )
}

/* ── Navbar ────────────────────────────────────────────── */
interface TabSpec {
  path: string
  label: string
  Icon: React.ComponentType<TabIconProps>
}

const LEFT_TABS: TabSpec[] = [
  { path: '/', label: 'Home', Icon: IconHome },
  { path: '/transactions', label: 'Transactions', Icon: IconList },
]
const RIGHT_TABS: TabSpec[] = [
  { path: '/accounts', label: 'Accounts', Icon: IconWallet },
  { path: '/insights', label: 'Insights', Icon: IconChart },
]

/* Which tab a page lights: the one it is opened from, as an iPhone app's tab
   bar keeps lit the tab you pushed a page from. It was a short list, so
   Debts and Recurring lit Home while Goals beside them lit nothing, and so
   did Budget, Settings and every settings page. Most pages have one way in
   and are listed. A category page opens from Budget (Home's) and from the
   Insights legend alike, so it keeps whichever tab was lit before it. The
   add forms light none: they are a task over the app, not a place in it. */
const TAB_OF: Array<[string, string]> = [
  ['/transactions', '/transactions'],
  ['/accounts', '/accounts'],
  ['/insights', '/insights'],
  ['/recap', '/insights'],
  ['/debts', '/'],
  ['/recurring', '/'],
  ['/goals', '/'],
  ['/budget', '/'],
  ['/achievements', '/'],
  ['/badges', '/'],
  ['/notifications', '/'],
  ['/settings', '/'],
  ['/import', '/'],
]
let lastLit = '/'

function litTab(pathname: string): string | null {
  if (pathname === '/') return (lastLit = '/')
  const hit = TAB_OF.find(([p]) => pathname === p || pathname.startsWith(`${p}/`))
  if (hit) return (lastLit = hit[1])
  if (pathname.startsWith('/categories/') || pathname.startsWith('/tags/')) return lastLit
  return null
}

function Tab({ path, label, Icon }: TabSpec) {
  const location = useLocation()
  const active = litTab(location.pathname) === path

  /* The tab you are already on, tapped again: back to the top, smoothly, as
     the platform's tab bars do. Deeper in the tab (an account from
     Accounts) the tap is a way back to the tab's first page, which the link
     does on its own. */
  const onClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    // The trailing tap of one that just closed a sheet or changed the page.
    if (tapsQuiet()) {
      e.preventDefault()
      return
    }
    if (location.pathname !== path) return
    e.preventDefault()
    document.getElementById('app-main')?.scrollTo({ top: 0, behavior: prefersReducedMotion() ? 'auto' : 'smooth' })
  }

  return (
    <NavLink
      to={path}
      onClick={onClick}
      /* nav-tab / nav-tab-icon: the icon gives under the thumb - see
         index.css. The most-pressed control in the app answered nothing. */
      className="nav-tab flex flex-col items-center gap-0.5 flex-1 py-2 transition-colors duration-quick"
      style={{ color: active ? 'var(--color-primary)' : undefined }}
    >
      <span className={`nav-tab-icon ${active ? 'text-primary' : 'text-slate-400 dark:text-slate-500'}`}>
        <Icon active={active} />
      </span>
      <span
        className={`text-10 font-medium tracking-wide ${
          active ? 'text-primary' : 'text-slate-400 dark:text-slate-500'
        }`}
      >
        {label}
      </span>
    </NavLink>
  )
}

/* How long the + must be held before it becomes quick log. Long enough not to
   fire on a firm tap, short enough that you do not wonder whether it worked. */
const HOLD_MS = 420
/* How far the finger may wander before the HOLD is abandoned. It does not
   decide whether the tap counts - see the note on the click handler. */
const SLOP_PX = 12

export interface NavbarProps {
  /** The Add button's box comes with it: its menu grows out of the button. */
  onAddClick?: (at: MenuAnchor) => void
  /** Its menu is open: the plus turns to a cross. */
  adding?: boolean
  /** Held: quick log opens, with the finger still down (features/logging/hooks/useVoice.ts). */
  onQuickLog?: (hold: Hold) => void
}

export default function Navbar({ onAddClick, onQuickLog, adding = false }: NavbarProps) {
  /* A page that has just changed: what was under the finger is gone too.
     Only on a change - not on the first render, which nothing was under. */
  const { key: locationKey } = useLocation()
  const shownKey = useRef(locationKey)
  useEffect(() => {
    if (shownKey.current !== locationKey) quietTaps(350)
    shownKey.current = locationKey
  }, [locationKey])
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const heldRef = useRef(false) // the hold fired: quick log is open already
  const downAt = useRef({ x: 0, y: 0 })

  const clearTimer = useCallback(() => {
    clearTimeout(timer.current ?? undefined)
    timer.current = null
  }, [])

  const startPress = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      heldRef.current = false
      downAt.current = { x: e.clientX, y: e.clientY }
      const plus = e.currentTarget.getBoundingClientRect()
      const { clientX: fromX, clientY: fromY } = e
      timer.current = setTimeout(() => {
        heldRef.current = true
        timer.current = null
        // A short buzz, so a hold is confirmed by feel rather than by the
        // overlay appearing - which on a slow frame lands after your thumb has
        // already left.
        try {
          navigator.vibrate?.(14)
        } catch {
          /* unsupported, or denied */
        }
        const hold: Hold = {
          down: true,
          upAt: 0,
          fromX,
          fromY,
          x: plus.left + plus.width / 2,
          y: plus.top + plus.height / 2,
        }
        /* Kept true here, not by quick log: the finger can lift before quick
           log has drawn, and it would never hear of it. On the window, since a
           mouse lets go over whatever has opened under it. */
        const lift = () => {
          hold.down = false
          hold.upAt = performance.now()
          window.removeEventListener('pointerup', lift)
          window.removeEventListener('pointercancel', lift)
        }
        window.addEventListener('pointerup', lift)
        window.addEventListener('pointercancel', lift)
        onQuickLog?.(hold)
      }, HOLD_MS)
    },
    [onQuickLog],
  )

  /*
    Slide off and the hold is off.

    This has to be measured from pointermove, not onPointerLeave, and that is
    not a stylistic preference. A touch pointer is IMPLICITLY CAPTURED to the
    element that received pointerdown, so pointerout - which is what React's
    onPointerLeave is built on - does not fire until the finger lifts. On a
    phone the leave handler therefore arrives strictly too late: the 420ms
    timer has already fired and quick log is already open.

    pointermove does fire during capture, so distance is the only signal that
    actually exists mid-gesture. Guarded on timer.current so a mouse merely
    travelling across the button does nothing.
  */
  const onMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      if (!timer.current) return
      const dx = e.clientX - downAt.current.x
      const dy = e.clientY - downAt.current.y
      if (dx * dx + dy * dy > SLOP_PX * SLOP_PX) clearTimer()
    },
    [clearTimer],
  )

  /*
    Releasing only ever STOPS the hold. It does not open the sheet.

    ── Why the tap is a click and not a pointerup ──

    It used to be. pointerdown armed the timer, pointermove past 12px latched
    a cancel flag, and pointerup opened the add sheet unless that flag was
    set. On an iPhone that worked. On Android it did not, and the report was
    that tapping + did nothing at all.

    Every step of a tap is a place that reasoning can be wrong, and all of the
    ways it can be wrong are platform-specific: how much a fat-thumb contact
    centroid drifts between down and up while the finger flattens (Android
    reports that drift, and 12px is inside it), whether the browser hands the
    gesture back as a pointercancel, whether pointerup lands on the element at
    all after a touch adjustment. Get any of them wrong and the button is
    simply dead, with no fallback, because pointerup was the only path in.

    The browser already answers all of it - that is what `click` IS on a touch
    screen, computed with the platform's own slop and its own idea of what a
    tap is. So the tap is a click now, and the pointer handlers are left with
    the one job the browser cannot do for us: run a timer while the finger is
    down. A hold suppresses the click that follows it, since the hold has
    already acted.

    It also means the + is finally operable from a keyboard, which a control
    wired to pointer events alone never was.
  */
  const endPress = useCallback(() => {
    clearTimer()
  }, [clearTimer])

  const onAdd = useCallback(
    (e: React.MouseEvent<HTMLButtonElement>) => {
      if (tapsQuiet()) return
      if (heldRef.current) {
        // The hold opened quick log; this is the click that trails it.
        heldRef.current = false
        return
      }
      onAddClick?.(anchorOf(e.currentTarget))
    },
    [onAddClick],
  )

  useEffect(() => () => clearTimeout(timer.current ?? undefined), [])

  /* Out of the way while the keyboard is up.
     A tab bar is pinned to the bottom of the LAYOUT viewport, which iOS does
     not shrink for the keyboard - so it ends up dragged into the middle of
     the screen with a strip of background under it, which is the gap you see.
     Following the visible viewport instead would leave a tab bar hovering on
     top of the keyboard, which is worse and is why no native app does it:
     nothing here is reachable while you are typing anyway.
     See shared/hooks/useKeyboardInset.ts. */
  const { open: keyboardOpen } = useKeyboardInset()

  return (
    <nav
      className={[
        'app-nav fixed bottom-0 inset-x-0 z-50',
        'flex items-center justify-around',
        'px-2',
        'bg-white/90 border-t border-slate-200/70',
        'dark:bg-navy/90 dark:border-white/[0.06]',
        'backdrop-filter backdrop-blur-xl',
        keyboardOpen && 'hidden',
      ]
        .filter(Boolean)
        .join(' ')}
      style={{ paddingTop: '8px', paddingBottom: '16px' }}
    >
      {/* left tabs */}
      {LEFT_TABS.map(t => (
        <Tab key={t.path} {...t} />
      ))}

      {/* center add button */}
      <div className="flex flex-col items-center flex-1">
        {/* Tap adds, hold quick-logs, slide off cancels.

            Pointer events rather than onClick, because the two gestures share
            one target: a timer starts on down and whichever fires first wins.

            The TAP is onClick, not onPointerUp - see the note on endPress for
            the Android bug that cost. The pointer handlers only run the hold
            timer: down arms it, move past the slop drops it, and up, leave or
            cancel stop it. */}
        <button
          onPointerDown={startPress}
          onPointerMove={onMove}
          onPointerUp={endPress}
          onPointerLeave={endPress}
          onPointerCancel={endPress}
          onClick={onAdd}
          onContextMenu={e => e.preventDefault()}
          aria-label="Add transaction. Hold to quick log."
          aria-haspopup="menu"
          aria-expanded={adding}
          className={[
            'w-14 h-14 rounded-full -mt-7',
            'flex items-center justify-center',
            'press press-chip',
            'border-4 border-white dark:border-navy',
            'select-none touch-none',
          ].join(' ')}
          style={{ background: 'var(--color-primary)' }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            className={cx('text-on-primary transition-[rotate] duration-quick ease-out', adding && 'rotate-45')}
          >
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>
        <span className="text-10 font-medium text-slate-400 dark:text-slate-500 mt-0.5">Add</span>
      </div>

      {/* right tabs */}
      {RIGHT_TABS.map(t => (
        <Tab key={t.path} {...t} />
      ))}
    </nav>
  )
}
