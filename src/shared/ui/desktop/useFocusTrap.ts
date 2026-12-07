import { useEffect } from 'react'

/** What Tab can land on. */
const FOCUSABLE = [
  'a[href]',
  'button:not([disabled])',
  'input:not([disabled]):not([type="hidden"])',
  'select:not([disabled])',
  'textarea:not([disabled])',
  '[tabindex]:not([tabindex="-1"])',
  '[contenteditable="true"]',
].join(', ')

/**
 * The elements inside `root` that Tab can reach, in order. Hidden ones are
 * left out: Tab would skip them anyway, and wrapping to one would lose focus.
 */
export function focusables(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>(FOCUSABLE)].filter(
    el => el.getClientRects().length > 0 || el === document.activeElement,
  )
}

/**
 * Keep a Tab press inside `root`: from the last control to the first, and
 * from the first (with Shift) to the last. Returns whether it moved focus.
 *
 * A Tab whose target is outside `root` is left alone - a phone sheet opened
 * from inside a drawer is portalled to the body, and owns its own Tab.
 */
export function trapTab(e: KeyboardEvent | React.KeyboardEvent, root: HTMLElement | null): boolean {
  if (e.key !== 'Tab' || !root || e.defaultPrevented) return false
  if (!root.contains(e.target as Node)) return false
  const list = focusables(root)
  if (list.length === 0) {
    e.preventDefault()
    root.focus({ preventScroll: true })
    return true
  }
  const first = list[0]
  const last = list[list.length - 1]
  const at = document.activeElement as HTMLElement | null
  // Focus on the panel itself (tabindex -1) counts as before the first.
  const onPanel = at === root
  if (e.shiftKey && (at === first || onPanel)) {
    e.preventDefault()
    last.focus()
    return true
  }
  if (!e.shiftKey && at === last) {
    e.preventDefault()
    first.focus()
    return true
  }
  return false
}

/**
 * A modal's focus: on opening, focus moves into `ref`'s element (the first
 * match of `initial`, tried in order, else the element itself); Tab stays
 * inside while it is open; on closing, focus goes back to whatever had it
 * before - the trigger, usually.
 *
 * Pass `initial` as a constant defined outside the component, so the effect
 * does not run again on every render. StrictMode's second run is harmless:
 * the first cleanup puts focus back where it was, and the second run reads
 * the same element as "before".
 *
 * @param initial selectors to focus first, in order of preference
 */
export default function useFocusTrap(
  ref: React.RefObject<HTMLElement | null>,
  active: boolean,
  initial?: readonly string[],
) {
  useEffect(() => {
    const root = ref.current
    if (!active || !root) return
    const before = document.activeElement as HTMLElement | null
    const find = () => {
      for (const sel of initial ?? []) {
        const el = root.querySelector<HTMLElement>(sel)
        if (el) return el
      }
      return null
    }
    const target = find()
    // Something inside already took focus (an input's own autofocus): leave it.
    if (!root.contains(document.activeElement)) (target ?? root).focus({ preventScroll: true })
    /* A form that is still loading (a lazy page in a drawer) has no field
       yet: watch for one for a moment, and move to it if focus is still
       resting on the panel - not if someone has already clicked elsewhere. */
    let watch: MutationObserver | null = null
    let giveUp = 0
    if (!target && initial?.length && typeof MutationObserver !== 'undefined') {
      watch = new MutationObserver(() => {
        const el = find()
        if (!el) return
        if (document.activeElement === root) el.focus({ preventScroll: true })
        watch?.disconnect()
      })
      watch.observe(root, { childList: true, subtree: true })
      giveUp = window.setTimeout(() => watch?.disconnect(), 1500)
    }
    const onKey = (e: KeyboardEvent) => {
      trapTab(e, root)
    }
    root.addEventListener('keydown', onKey)
    return () => {
      watch?.disconnect()
      window.clearTimeout(giveUp)
      root.removeEventListener('keydown', onKey)
      if (before && before !== document.body && before.isConnected) before.focus({ preventScroll: true })
    }
  }, [ref, active, initial])
}
