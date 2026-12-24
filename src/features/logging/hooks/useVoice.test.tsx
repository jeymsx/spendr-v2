// @vitest-environment jsdom
import { act, cleanup, renderHook } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { LONGEST_MS } from '@/features/logging/lib/voice/mic'
import { TALK_MS } from '@/features/logging/lib/voice/talk'

import { useVoice } from './useVoice'

import type { SmartLogging } from './useSmartLogging'
import type { Mic } from '@/features/logging/lib/voice/mic'
import type { Hold } from '@/features/logging/lib/voice/talk'

/**
 * The races: a finger that lifts, a yes that comes late, an answer after
 * Cancel. What must hold through all of them is that the microphone is never
 * left on, and that nothing is sent that was not let go of on purpose. The
 * whole of it, in a browser, is dev/qa/talk-to-log.mjs.
 */
const fake = vi.hoisted(() => ({
  allow: null as null | ((mic: unknown) => void),
  refuse: null as null | ((e: unknown) => void),
  state: 'granted',
  hear: vi.fn(),
}))
vi.mock('@/features/logging/lib/voice/mic', async real => ({
  ...(await real<object>()),
  canRecord: () => true,
  micAllowed: async () => fake.state,
  openMic: () =>
    new Promise((yes, no) => {
      fake.allow = yes
      fake.refuse = no
    }),
}))
vi.mock('@/features/logging/lib/smart/askSmart', async real => ({ ...(await real<object>()), askToHear: fake.hear }))

const talking = Float32Array.from({ length: 16_000 }, (_, i) => 0.3 * Math.sin(i / 10))
const newMic = (samples = talking) =>
  ({ level: () => 0, finish: vi.fn(async () => samples), cancel: vi.fn() }) satisfies Mic
const smart: SmartLogging = { possible: true, signedIn: true, on: true, answered: true, set: async () => {} }

function setup(over: Partial<SmartLogging> = {}, down = true) {
  const hold: Hold = { down, upAt: 0, fromX: 100, fromY: 700, x: 100, y: 700 }
  const onType = vi.fn()
  const onHeard = vi.fn(() => true)
  const view = renderHook(() => useVoice({ hold, smart: { ...smart, ...over }, onType, onHeard }))
  const lift = (type = 'pointerup') =>
    act(async () => {
      hold.down = false
      window.dispatchEvent(new Event(type))
    })
  return {
    hold,
    onType,
    onHeard,
    lift,
    unmount: view.unmount,
    at: () => view.result.current.talk,
    voice: () => view.result.current,
  }
}
const wait = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms))
const allow = (mic: Mic) => act(async () => fake.allow?.(mic))

beforeEach(() => {
  vi.useFakeTimers()
  fake.allow = fake.refuse = null
  fake.state = 'granted'
  fake.hear.mockReset().mockResolvedValue({ ok: true, text: 'grab 250' })
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
})

describe('holding the + to talk', () => {
  it('let go before it listens: typing, and the microphone is never asked for', async () => {
    const v = setup()
    await wait(TALK_MS - 100)
    await v.lift()
    await wait(2000)
    expect(v.at()).toEqual({ at: 'typing' })
    expect(v.onType).toHaveBeenCalled()
    expect(fake.allow).toBeNull()
  })

  it('lifted before quick log had drawn: typing', async () => {
    const v = setup({}, false)
    await wait(2000)
    expect(v.at().at).toBe('typing')
    expect(fake.allow).toBeNull()
  })

  it('let go while the microphone starts: what opens late is shut again', async () => {
    const v = setup()
    await wait(TALK_MS)
    await v.lift()
    const mic = newMic()
    await allow(mic)
    expect(v.at().at).toBe('typing')
    expect(mic.cancel).toHaveBeenCalled()
  })

  it('let go to tap Allow: it listens until it is tapped', async () => {
    fake.state = 'prompt'
    const v = setup()
    await wait(TALK_MS)
    expect(v.at()).toMatchObject({ at: 'starting', prompt: true })
    await v.lift()
    await allow(newMic())
    expect(v.at()).toMatchObject({ at: 'listening', by: 'tap' })
  })

  it('the phone’s own question takes the finger: the same, where the browser does not say it will ask', async () => {
    fake.state = 'unknown'
    const v = setup()
    await wait(TALK_MS)
    await v.lift('pointercancel')
    await allow(newMic())
    expect(v.at()).toMatchObject({ at: 'listening', by: 'tap' })
  })

  it('let go when done: heard, then the list', async () => {
    const v = setup()
    await wait(TALK_MS)
    const mic = newMic()
    await allow(mic)
    expect(v.at()).toMatchObject({ at: 'listening', by: 'hold' })
    await v.lift()
    await wait(0)
    expect(mic.finish).toHaveBeenCalledTimes(1)
    expect(v.at()).toEqual({ at: 'heard', words: 'grab 250' })
    await wait(1000)
    expect(v.at()).toEqual({ at: 'list', words: 'grab 250' })
  })

  it('refused: why, and typing', async () => {
    const v = setup()
    await wait(TALK_MS)
    await act(async () => fake.refuse?.({ name: 'NotAllowedError' }))
    expect(v.at()).toMatchObject({ at: 'typing', trouble: expect.stringMatching(/isn’t allowed/) })
  })

  it('after a Not now it is only quick log again', async () => {
    const v = setup({ on: false, answered: true })
    await wait(3000)
    expect(v.at().at).toBe('typing')
  })

  it('asked for the first time, and then carried on with', async () => {
    const v = setup({ on: false, answered: false })
    await wait(TALK_MS)
    expect(v.at().at).toBe('asking')
    expect(fake.allow).toBeNull()
    await v.lift()
    expect(v.at().at).toBe('asking')
    await act(async () => v.voice().carryOn())
    await allow(newMic())
    expect(v.at()).toMatchObject({ at: 'listening', by: 'tap' })
  })
})

describe('what is said', () => {
  const listening = async (mic: Mic) => {
    const v = setup()
    await wait(TALK_MS)
    await allow(mic)
    return v
  }

  it('nothing: never sent', async () => {
    const v = await listening(newMic(new Float32Array(16_000)))
    await v.lift()
    await wait(0)
    expect(v.at()).toMatchObject({ at: 'typing', trouble: expect.stringMatching(/didn’t hear/) })
    expect(fake.hear).not.toHaveBeenCalled()
  })

  it('an answer after Cancel is dropped', async () => {
    let answer: (r: unknown) => void = () => {}
    fake.hear.mockReturnValue(new Promise(r => (answer = r)))
    const v = await listening(newMic())
    await v.lift()
    await wait(0)
    expect(v.at().at).toBe('reading')
    await act(async () => v.voice().cancel())
    await act(async () => answer({ ok: true, text: 'grab 250' }))
    expect(v.at()).toEqual({ at: 'typing' })
    expect(v.onHeard).not.toHaveBeenCalled()
  })

  it('too long: it is read without waiting for the finger', async () => {
    const mic = newMic()
    const v = await listening(mic)
    await wait(LONGEST_MS)
    expect(mic.finish).toHaveBeenCalled()
    await wait(0)
    expect(v.at()).toEqual({ at: 'heard', words: 'grab 250', full: true })
  })

  it('too long, with nothing in it to log: back to typing, and that the time ran out', async () => {
    const v = await listening(newMic())
    v.onHeard.mockReturnValue(false)
    await wait(LONGEST_MS)
    await wait(0)
    expect(v.at()).toEqual({ at: 'typing', full: true })
  })

  it('the app is left: thrown away, and it says so', async () => {
    const mic = newMic()
    const v = await listening(mic)
    vi.spyOn(document, 'visibilityState', 'get').mockReturnValue('hidden')
    await act(async () => void document.dispatchEvent(new Event('visibilitychange')))
    vi.restoreAllMocks()
    expect(mic.cancel).toHaveBeenCalled()
    expect(v.at()).toMatchObject({ at: 'typing', trouble: expect.stringMatching(/left Spendr/) })
  })

  it('quick log is closed: the microphone goes with it', async () => {
    const mic = newMic()
    const v = await listening(mic)
    v.unmount()
    expect(mic.cancel).toHaveBeenCalled()
  })
})
