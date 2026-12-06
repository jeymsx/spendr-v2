/**
 * The in-app splash: index.html's #boot-splash, and when it goes.
 *
 * It is painted with the page, before any script, in the page's own colour -
 * the same picture as iOS's launch image (scripts/make-splash.mjs) - so
 * opening the app is one still picture and then the first screen, never a
 * spinner, a white flash, or a layout drawing itself.
 *
 * It leaves when the first real screen is in #root: anything that is not one
 * of the boot spinners, which carry `data-booting` (Shell's Booting, App's
 * and WebApp's LoadingScreen). Then a 200ms fade, or none under Reduce
 * Motion, and it is removed so it can never sit over the app. A ceiling of a
 * few seconds stops a slow or broken start from hiding behind it.
 */
import { prefersReducedMotion } from '../components/ui/motion'

const CEILING_MS = 6000
const FADE_MS = 200

/** Fade the splash out and remove it. Safe to call more than once. */
export function dismissSplash() {
  const el = document.getElementById('boot-splash')
  if (!el || el.dataset.leaving) return
  el.dataset.leaving = '1'
  if (prefersReducedMotion()) { el.remove(); return }
  el.classList.add('is-leaving')
  setTimeout(() => el.remove(), FADE_MS + 50)
}

/**
 * Whether #root shows a real screen rather than nothing or a boot spinner.
 * @param {Element|null} root
 */
export function showsRealScreen(root) {
  if (!root || !root.firstElementChild) return false
  return !root.querySelector('[data-booting]')
}

/** Watch #root and dismiss the splash at its first real screen. */
export function watchForFirstScreen() {
  const root = document.getElementById('root')
  if (!root || !document.getElementById('boot-splash')) return
  /** @type {MutationObserver|null} */
  let observer = null
  /** @type {ReturnType<typeof setTimeout>|undefined} */
  let ceiling
  const done = () => {
    observer?.disconnect()
    clearTimeout(ceiling)
    // One frame later, so the screen has painted under the splash first.
    requestAnimationFrame(() => requestAnimationFrame(dismissSplash))
  }
  ceiling = setTimeout(done, CEILING_MS)
  observer = new MutationObserver(() => { if (showsRealScreen(root)) done() })
  observer.observe(root, { childList: true, subtree: true, attributes: true, attributeFilter: ['data-booting'] })
}
