// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import { beginReturn, closeInto, openFrom } from './zoom'

/**
 * A card opening into its page through the View Transitions API, and the
 * page closing back into it. jsdom has no such API, so a stand-in runs the
 * update the way a browser does - at once, holding the transition open
 * until the promise it returns settles - and records what was named when.
 */

let started: { update: () => Promise<void> | void; settled: Promise<void> }[] = []
const names = () => ({
  main: document.getElementById('app-main')?.style.viewTransitionName ?? '',
})

beforeEach(() => {
  started = []
  document.body.innerHTML = '<main id="app-main"><a data-zoom="trend" id="card">Trend</a></main>'
  // A test stand-in, with only the parts of a transition the module reads.
  document.startViewTransition = ((update: () => Promise<void> | void) => {
    const settled = Promise.resolve().then(update)
    started.push({ update, settled })
    return { finished: settled.then(() => {}), ready: settled, updateCallbackDone: settled }
  }) as unknown as Document['startViewTransition']
  window.history.replaceState({ key: 'overview' }, '')
  // On screen, for Back to close into.
  card().getBoundingClientRect = () =>
    ({ top: 100, bottom: 232, left: 20, right: 190, width: 170, height: 132 }) as DOMRect
  vi.useFakeTimers()
})

afterEach(() => {
  // jsdom's document has none of its own, so it goes back to having none.
  delete (document as Partial<Document>).startViewTransition
  vi.useRealTimers()
})

const card = () => document.getElementById('card') as HTMLElement
/** What the page closes into, while it does. */
const copyOnScreen = () =>
  [...document.querySelectorAll<HTMLElement>('body > *')].find(e => e.style.viewTransitionName === 'insight-zoom') ??
  null

describe('the card zoom', () => {
  it('opens through a transition, naming the card first and the page after', async () => {
    let namedAtGo = null
    openFrom(
      card(),
      () => {
        namedAtGo = { card: card().style.viewTransitionName, ...names() }
        window.history.pushState({ key: 'trend-page' }, '')
      },
      'trend',
    )
    expect(started).toHaveLength(1)
    expect(card().style.viewTransitionName).toBe('insight-zoom')
    // No page says it is ready here: the hold lets go by itself.
    await vi.advanceTimersByTimeAsync(1000)
    await started[0].settled
    expect(namedAtGo).toEqual({ card: '', main: 'insight-zoom' })
  })

  it('goes straight back from a page no card opened', () => {
    const go = vi.fn()
    closeInto(go)
    expect(go).toHaveBeenCalledOnce()
    expect(started).toHaveLength(0)
  })

  it('closes into the card the page was opened from, once the overview lands it', async () => {
    openFrom(card(), () => window.history.pushState({ key: 'trend-page' }, ''), 'trend')
    await vi.advanceTimersByTimeAsync(1000)
    await started[0].settled

    let landed: { card: string; copy: HTMLElement | null } | null = null
    closeInto(() => {
      window.history.back()
      // The overview mounting after Back: it lands the card once it is in place.
      const landing = beginReturn(true)
      landing?.land()
      landed = { card: card().style.viewTransitionName, copy: copyOnScreen() }
    })
    expect(started).toHaveLength(2)
    await started[1].settled
    /* Into a copy laid over the card, never the card: an iPhone leaves
       whatever a transition ends on undrawn. */
    expect(landed!.card).toBe('')
    expect(landed!.copy?.textContent).toBe('Trend')
    expect(landed!.copy?.style.left).toBe('20px')
    expect(landed!.copy?.getAttribute('data-zoom')).toBeNull()
    // And the copy goes once it is over, with nothing left named.
    await vi.advanceTimersByTimeAsync(50)
    expect(copyOnScreen()).toBeNull()
    expect(names().main).toBe('')
  })

  it('does not close into a card from the same page reached another way', async () => {
    openFrom(card(), () => window.history.pushState({ key: 'trend-page' }, ''), 'trend')
    await vi.advanceTimersByTimeAsync(1000)
    await started[0].settled
    // Left by the tab bar, and the same page opened again from Home: a new entry.
    window.history.pushState({ key: 'home' }, '')
    window.history.pushState({ key: 'trend-again' }, '')
    const go = vi.fn()
    closeInto(go)
    expect(go).toHaveBeenCalledOnce()
    expect(started).toHaveLength(1)
  })
})
