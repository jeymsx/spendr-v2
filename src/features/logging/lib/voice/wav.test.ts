import { describe, expect, it } from 'vitest'

import { isSilent, RATE, resample, toBase64, toWav } from './wav'

import { wavSeconds } from '../../../../../supabase/functions/spendr-ai/index'

const tone = (seconds: number, loud: number, rate = RATE) =>
  Float32Array.from({ length: seconds * rate }, (_, i) => loud * Math.sin((i / rate) * 2 * Math.PI * 220))

describe('a recording, written out', () => {
  it('is a file the server takes, and as long as it was', () => {
    expect(wavSeconds(toBase64(toWav(tone(2, 0.4))))).toBeCloseTo(2, 3)
  })

  it('keeps its samples, and never past the loudest there is', () => {
    const view = new DataView(toWav(Float32Array.from([0, 0.5, -0.5, 4, -4])).buffer)
    const at = (i: number) => view.getInt16(44 + i * 2, true)
    expect([0, 1, 2, 3, 4].map(at)).toEqual([0, 16384, -16383, 32767, -32767])
  })

  it('base64 of a long one is right to the last byte', () => {
    const bytes = Uint8Array.from({ length: 20_001 }, (_, i) => i % 256)
    expect(Uint8Array.from(atob(toBase64(bytes)), c => c.charCodeAt(0))).toEqual(bytes)
  })
})

describe('fewer samples a second', () => {
  it.each([48_000, 44_100, 16_000])('from %i, it lasts as long', rate => {
    expect(resample(tone(1, 0.5, rate), rate).length / RATE).toBeCloseTo(1, 2)
  })

  it('and is as loud', () => {
    const most = (s: Float32Array) => s.reduce((m, v) => Math.max(m, Math.abs(v)), 0)
    expect(most(resample(tone(1, 0.5, 48_000), 48_000))).toBeCloseTo(0.5, 1)
  })

  it('of nothing is nothing', () => {
    expect(resample(new Float32Array(0), 48_000).length).toBe(0)
  })
})

describe('silence', () => {
  it('a quiet room, a knock, and a tap too short to say anything', () => {
    expect(isSilent(tone(3, 0.004))).toBe(true)
    const knock = new Float32Array(RATE * 2)
    knock.set(tone(0.05, 0.9), RATE)
    expect(isSilent(knock)).toBe(true)
    expect(isSilent(tone(0.1, 0.9))).toBe(true)
  })

  it('is not somebody talking low', () => {
    expect(isSilent(tone(1, 0.03))).toBe(false)
  })
})
