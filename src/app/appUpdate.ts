import { matchPath } from 'react-router-dom'

import { formGuarded } from '@/shared/lib/backGuard'
import { updateHeld } from '@/shared/lib/holdUpdate'
import { typing } from '@/shared/lib/keyboard'

import { canPullToSync } from './phone/pullToSync'

/**
 * A new version, brought in without anyone closing the app.
 *
 * ── What happens on its own ──
 *
 * The service worker opens Spendr from the copy on the device, and fetches a
 * new version behind it. That version then waits: a browser lets it take over
 * only when no page of the old one is left. A refresh does not count, and an
 * iPhone keeps an app you swiped away from for days, so it could take several
 * tries to see a release. Nor does coming back to the app look for one.
 *
 * ── What this does ──
 *
 * It looks each time Spendr is opened or come back to. A version that is
 * ready in the first moments, before anything is touched, takes over there
 * and then: the page loads again, under the splash. After that it waits for
 * the next time you come back.
 *
 * Never over something it would lose: a form, a pop-up, a page where things
 * are made, words in a field, an Undo still on offer, or what a feature says
 * itself (shared/lib/holdUpdate.ts).
 *
 * The new version is asked to take over, and does not do so by itself
 * (registerType in vite.config.ts), because that deletes the old version's
 * files. A page still open on them could no longer fetch a screen it had not
 * shown yet.
 */

/** How long after opening, or coming back, a new version may still take over. */
export const QUIET_MS = 10_000
const LOOK_MS = 400
/** Left open on a computer, it is looked for this often. */
const CHECK_MS = 60 * 60 * 1000
/** One switch and then a rest: DevTools' "Update on reload" makes a new worker of every load. */
const REST_MS = 60_000
const SWITCHED_KEY = 'spendr-switched'

/** Where something is made or gone through, besides the pages a pull leaves alone. */
const BUSY_PAGES = ['/ask', '/tidy', '/login', '/onboarding', '/recap/*', '/wrapped/*', '/wishlist/:id']
/** Settings pages with nothing on them to lose. */
const CALM_SETTINGS = ['/settings', '/settings/changelog']

const OPEN = [
  '[role="dialog"]',
  '[role="alertdialog"]',
  '[aria-modal="true"]',
  '[role="menu"]',
  // Rows being picked.
  '.pick-bar',
  // A toast with an Undo, on the phone and on the computer.
  '.toast-host button',
  '[data-sonner-toast] button',
].join(',')
const WORDS = 'textarea, input:not([type]), input[type="text"], input[type="search"]'

const on = (paths: string[], pathname: string) => paths.some(path => matchPath({ path, end: true }, pathname))
const locked = () => document.documentElement.classList.contains('app-locked')

/** Whether loading the page again now would lose something, or get in the way. */
export function inTheMiddle(pathname = window.location.pathname) {
  if (on(BUSY_PAGES, pathname)) return true
  if (!canPullToSync(pathname) && !on(CALM_SETTINGS, pathname)) return true
  if (formGuarded() || updateHeld() || typing(document.activeElement)) return true
  if (document.querySelector(OPEN)) return true
  return [...document.querySelectorAll<HTMLInputElement | HTMLTextAreaElement>(WORDS)].some(el => el.value !== '')
}

function justSwitched() {
  try {
    return Date.now() - Number(sessionStorage.getItem(SWITCHED_KEY) ?? 0) < REST_MS
  } catch {
    return false
  }
}

/** Starts looking. `reload` is for tests. Gives back how to stop. */
export function keepUpToDate(reload: () => void = () => window.location.reload()) {
  const sw = typeof navigator === 'undefined' ? undefined : navigator.serviceWorker
  if (!sw) return () => {}

  let reg: ServiceWorkerRegistration | null = null
  let looking: ReturnType<typeof setInterval> | undefined
  let quietUntil = 0
  let touched = false
  /** The new version has taken over, and this page is still the old one's. */
  let behind = false
  let leaving = false
  // A page with no worker yet is as new as they come: its first one is not an update.
  let had = !!sw.controller

  const mayLeave = () => !touched && !document.hidden && !locked() && !inTheMiddle() && !justSwitched()

  const leave = () => {
    if (leaving) return
    leaving = true
    try {
      sessionStorage.setItem(SWITCHED_KEY, String(Date.now()))
    } catch {
      /* private mode: a loop needs DevTools anyway */
    }
    reload()
  }

  const rest = () => {
    clearInterval(looking)
    looking = undefined
  }

  const look = () => {
    /* Behind the lock nobody has started yet, so the moments are counted from
       when it opens. Never under it: Face ID's prompt would go with the page. */
    if (locked()) quietUntil = Date.now() + QUIET_MS
    if (touched || document.hidden || Date.now() > quietUntil) {
      rest()
      return
    }
    if (!behind && !reg?.waiting) return
    if (!mayLeave()) return
    if (behind) leave()
    else reg?.waiting?.postMessage({ type: 'SKIP_WAITING' })
  }

  const check = () => {
    // Offline, or the site not answering: the next look will do.
    reg?.update().catch(() => {})
  }

  const arrive = () => {
    quietUntil = Date.now() + QUIET_MS
    touched = false
    rest()
    looking = setInterval(look, LOOK_MS)
    check()
  }

  const onVisible = () => {
    // After the lock's own listener, which is what puts it up.
    if (document.visibilityState === 'visible') setTimeout(arrive, 0)
    else rest()
  }
  // Back from the browser's own store of pages, with everything as it was left.
  const onShow = (e: PageTransitionEvent) => {
    if (e.persisted) arrive()
  }
  const onTouch = () => {
    if (!locked()) touched = true
  }
  const onTaken = () => {
    if (!had) {
      had = true
      return
    }
    behind = true
    // Asked for here a moment ago, or by another tab: this one when it can.
    if (Date.now() <= quietUntil && mayLeave()) leave()
  }

  const TOUCHES = ['pointerdown', 'touchstart', 'keydown', 'wheel'] as const
  for (const t of TOUCHES) window.addEventListener(t, onTouch, { capture: true, passive: true })
  document.addEventListener('visibilitychange', onVisible)
  window.addEventListener('pageshow', onShow)
  window.addEventListener('online', check)
  sw.addEventListener('controllerchange', onTaken)
  const hourly = setInterval(check, CHECK_MS)

  let ended = false
  arrive()
  sw.ready.then(
    r => {
      if (ended) return
      reg = r
      check()
    },
    () => {},
  )

  return () => {
    ended = true
    rest()
    clearInterval(hourly)
    for (const t of TOUCHES) window.removeEventListener(t, onTouch, { capture: true })
    document.removeEventListener('visibilitychange', onVisible)
    window.removeEventListener('pageshow', onShow)
    window.removeEventListener('online', check)
    sw.removeEventListener('controllerchange', onTaken)
  }
}
