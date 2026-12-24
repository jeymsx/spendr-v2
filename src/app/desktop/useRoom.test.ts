import { describe, expect, it } from 'vitest'

import { roomFor } from './useRoom'

describe('roomFor', () => {
  it('is the window alone while the pane is shut', () => {
    expect(roomFor(1440, false)).toEqual([])
    expect(roomFor(1279, false)).toEqual([1279])
    expect(roomFor(1100, false)).toEqual([1279, 1219, 1179])
  })
  it('gives the pane its share of a wide window', () => {
    expect(roomFor(1440, true)).toEqual([1279, 1219, 1179])
    expect(roomFor(1600, true)).toEqual([1279, 1219])
    expect(roomFor(1920, true)).toEqual([])
  })
  it('and none of a small one, where it lies over the page', () => {
    expect(roomFor(1279, true)).toEqual([1279])
  })
})
