// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { holdUpdateWhile } from '@/shared/lib/holdUpdate'

import { inTheMiddle, keepUpToDate, QUIET_MS } from './appUpdate'

/** A worker container: `waiting` is a new version, ready and not yet in charge. */
function fakeWorker({ controlled = true } = {}) {
  const target = document.createElement('div')
  const reg = {
    waiting: null as null | { postMessage: ReturnType<typeof vi.fn> },
    update: vi.fn(() => Promise.resolve()),
  }
  const sw = Object.assign(target, { controller: controlled ? {} : null, ready: Promise.resolve(reg) })
  const taken = () => target.dispatchEvent(new Event('controllerchange'))
  const arrives = () => {
    reg.waiting = {
      postMessage: vi.fn(() => {
        reg.waiting = null
        taken()
      }),
    }
    return reg.waiting
  }
  Object.defineProperty(navigator, 'serviceWorker', { value: sw, configurable: true })
  return { reg, arrives, taken }
}

let shown = 'visible'
const show = (state: 'visible' | 'hidden') => {
  shown = state
  document.dispatchEvent(new Event('visibilitychange'))
}
const go = (path: string) => window.history.replaceState(null, '', path)
const pass = (ms: number) => vi.advanceTimersByTimeAsync(ms)
const tap = () => window.dispatchEvent(new Event('pointerdown'))

let stop = () => {}
const reload = vi.fn()

beforeEach(() => {
  vi.useFakeTimers()
  shown = 'visible'
  Object.defineProperty(document, 'visibilityState', { get: () => shown, configurable: true })
  Object.defineProperty(document, 'hidden', { get: () => shown === 'hidden', configurable: true })
  sessionStorage.clear()
  document.body.innerHTML = ''
  document.documentElement.className = ''
  reload.mockClear()
  go('/')
})
afterEach(() => {
  stop()
  stop = () => {}
  vi.useRealTimers()
  Reflect.deleteProperty(navigator, 'serviceWorker')
})

describe('a new version', () => {
  it('takes over on opening, when it is ready before anything is touched', async () => {
    const { reg, arrives } = fakeWorker()
    stop = keepUpToDate(reload)
    await pass(1000)
    expect(reg.update).toHaveBeenCalled()
    expect(reload).not.toHaveBeenCalled()
    const next = arrives()
    await pass(500)
    expect(next.postMessage).toHaveBeenCalledWith({ type: 'SKIP_WAITING' })
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('waits once you have started, and takes over when you come back', async () => {
    const { reg, arrives } = fakeWorker()
    stop = keepUpToDate(reload)
    await pass(500)
    tap()
    const next = arrives()
    await pass(QUIET_MS * 3)
    expect(next.postMessage).not.toHaveBeenCalled()
    show('hidden')
    await pass(5000)
    const looked = reg.update.mock.calls.length
    expect(reload).not.toHaveBeenCalled()
    show('visible')
    await pass(500)
    expect(reg.update.mock.calls.length).toBeGreaterThan(looked)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('does not take over after the first moments, touched or not', async () => {
    const { arrives } = fakeWorker()
    stop = keepUpToDate(reload)
    await pass(QUIET_MS + 1000)
    arrives()
    await pass(QUIET_MS)
    expect(reload).not.toHaveBeenCalled()
  })

  it('waits for the lock, and counts from when it opens', async () => {
    const { arrives } = fakeWorker()
    document.documentElement.classList.add('app-locked')
    stop = keepUpToDate(reload)
    arrives()
    await pass(QUIET_MS * 4)
    tap() // the PIN
    expect(reload).not.toHaveBeenCalled()
    document.documentElement.classList.remove('app-locked')
    await pass(500)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('is not what a first visit gets', async () => {
    const { taken } = fakeWorker({ controlled: false })
    stop = keepUpToDate(reload)
    await pass(500)
    taken()
    await pass(1000)
    expect(reload).not.toHaveBeenCalled()
  })

  it('taken by another tab, waits here until you come back', async () => {
    const { taken } = fakeWorker()
    stop = keepUpToDate(reload)
    await pass(500)
    tap()
    taken()
    await pass(1000)
    expect(reload).not.toHaveBeenCalled()
    show('hidden')
    show('visible')
    await pass(500)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('never loads the page over and over', async () => {
    const first = fakeWorker()
    stop = keepUpToDate(reload)
    first.arrives()
    await pass(500)
    expect(reload).toHaveBeenCalledTimes(1)
    stop()
    // The page again, and a new worker again.
    const second = fakeWorker()
    stop = keepUpToDate(reload)
    second.arrives()
    await pass(QUIET_MS)
    expect(reload).toHaveBeenCalledTimes(1)
  })

  it('is nothing to a browser without workers', () => {
    expect(() => keepUpToDate(reload)()).not.toThrow()
  })
})

describe('in the middle of something', () => {
  it('is any page where things are made', () => {
    for (const p of [
      '/expense',
      '/notes/4',
      '/import',
      '/ask',
      '/tidy',
      '/onboarding',
      '/settings/backup',
      '/recap/2026-11',
    ])
      expect(inTheMiddle(p), p).toBe(true)
    for (const p of ['/', '/transactions', '/accounts', '/accounts/3', '/insights', '/settings', '/settings/changelog'])
      expect(inTheMiddle(p), p).toBe(false)
  })

  it('is a pop-up, a menu, an Undo, or words in a field', () => {
    for (const html of [
      '<div role="dialog"></div>',
      '<div role="menu"></div>',
      '<div class="pick-bar"></div>',
      '<div class="toast-host"><button>Undo</button></div>',
      '<input type="search" value="rent">',
      '<textarea>half a thought</textarea>',
    ]) {
      document.body.innerHTML = html
      expect(inTheMiddle('/'), html).toBe(true)
    }
    document.body.innerHTML = '<div class="toast-host"></div><input type="search"><input type="checkbox" value="on">'
    expect(inTheMiddle('/')).toBe(false)
  })

  it('is a field with the keyboard, empty or not', () => {
    document.body.innerHTML = '<input type="number">'
    document.querySelector('input')?.focus()
    expect(inTheMiddle('/')).toBe(true)
  })

  it('is whatever a feature says', () => {
    let busy = true
    const letGo = holdUpdateWhile(() => busy)
    expect(inTheMiddle('/')).toBe(true)
    busy = false
    expect(inTheMiddle('/')).toBe(false)
    busy = true
    letGo()
    expect(inTheMiddle('/')).toBe(false)
  })
})
