// @vitest-environment jsdom
import { render, fireEvent, cleanup } from '@testing-library/react'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import SwipeConfirm from './SwipeConfirm'

/* jsdom has no layout, so give the track a phone's width: 345px wide, which
   leaves 293px of travel for the 44px knob inside 4px of padding. */
let restoreWidth: (() => unknown) | undefined
let restoreRect: (() => void) | undefined
beforeEach(() => {
  const w = Object.getOwnPropertyDescriptor(HTMLElement.prototype, 'clientWidth')
  Object.defineProperty(HTMLElement.prototype, 'clientWidth', { configurable: true, get: () => 345 })
  restoreWidth = () => w && Object.defineProperty(HTMLElement.prototype, 'clientWidth', w)
  const r = HTMLElement.prototype.getBoundingClientRect
  HTMLElement.prototype.getBoundingClientRect = () => ({
    left: 0,
    top: 0,
    right: 345,
    bottom: 52,
    width: 345,
    height: 52,
    x: 0,
    y: 0,
    toJSON() {},
  })
  restoreRect = () => {
    HTMLElement.prototype.getBoundingClientRect = r
  }
})
afterEach(() => {
  cleanup()
  restoreWidth?.()
  restoreRect?.()
})

function track(onConfirm: () => void) {
  const { getByRole } = render(<SwipeConfirm onConfirm={onConfirm} label="Swipe to delete" />)
  return getByRole('button')
}

describe('SwipeConfirm', () => {
  it('does not confirm on a tap near the right end', () => {
    const onConfirm = vi.fn()
    const el = track(onConfirm)
    fireEvent.pointerDown(el, { clientX: 330, pointerId: 1 })
    fireEvent.pointerUp(el, { clientX: 330, pointerId: 1 })
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('confirms a drag from the left to the end', () => {
    const onConfirm = vi.fn()
    const el = track(onConfirm)
    fireEvent.pointerDown(el, { clientX: 20, pointerId: 1 })
    fireEvent.pointerMove(el, { clientX: 200, pointerId: 1 })
    fireEvent.pointerMove(el, { clientX: 335, pointerId: 1 })
    fireEvent.pointerUp(el, { clientX: 335, pointerId: 1 })
    expect(onConfirm).toHaveBeenCalledTimes(1)
  })

  it('does not confirm a drag released short of the end', () => {
    const onConfirm = vi.fn()
    const el = track(onConfirm)
    fireEvent.pointerDown(el, { clientX: 20, pointerId: 1 })
    fireEvent.pointerMove(el, { clientX: 180, pointerId: 1 })
    fireEvent.pointerUp(el, { clientX: 180, pointerId: 1 })
    expect(onConfirm).not.toHaveBeenCalled()
  })

  it('moves the knob by transform, without a render, and glides home on release', () => {
    const onConfirm = vi.fn()
    const el = track(onConfirm)
    const knob = el.querySelector('svg')?.parentElement as HTMLElement
    const label = el.querySelector('span') as HTMLElement
    fireEvent.pointerDown(el, { clientX: 20, pointerId: 1 })
    fireEvent.pointerMove(el, { clientX: 180, pointerId: 1 })
    // 180 - 4px of padding - half the 44px knob.
    expect(knob.style.transform).toBe('translate(calc(-50% + 154px), -50%)')
    expect(knob.style.transition).toBe('none')
    expect(Number(label.style.opacity)).toBeCloseTo(1 - (154 / 293) * 0.8)
    fireEvent.pointerUp(el, { clientX: 180, pointerId: 1 })
    expect(knob.style.transform).toBe('translate(calc(-50% + 0px), -50%)')
    expect(knob.style.transition).toContain('transform 220ms')
  })
})
