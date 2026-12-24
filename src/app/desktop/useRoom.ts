import { useLayoutEffect } from 'react'

/** Ask Spendr's pane and the gap beside it (web.css .ask-pane). */
const PANE = 396
/** The narrowest window that still has room for the page and the pane side by side. */
export const BESIDE = 1280

/** The widths the computer's pages rearrange at, widest first. */
const STEPS = [1279, 1219, 1179] as const

/** Which of those a window this wide is under, with the pane taking its share of it. */
export function roomFor(width: number, asking: boolean): number[] {
  const room = asking && width >= BESIDE ? width - PANE : width
  return STEPS.filter(step => room <= step)
}

/**
 * Keeps `room-1279`, `room-1219` and `room-1179` on <html> while the page has
 * no more room than a window that wide would give it.
 *
 * They were media queries. A media query knows the window and not the pane
 * open beside the page, so with Ask Spendr up on a laptop a page was laid
 * out for 1440 in the space of 1044, and its side column cut every name to
 * a letter. Not a container query either: the page would become the
 * container its own fixed sheets are measured from.
 */
export function useRoom(asking: boolean) {
  useLayoutEffect(() => {
    const root = document.documentElement
    const fit = () => {
      const under = roomFor(window.innerWidth, asking)
      for (const step of STEPS) root.classList.toggle(`room-${step}`, under.includes(step))
    }
    fit()
    window.addEventListener('resize', fit)
    return () => {
      window.removeEventListener('resize', fit)
      for (const step of STEPS) root.classList.remove(`room-${step}`)
    }
  }, [asking])
}
