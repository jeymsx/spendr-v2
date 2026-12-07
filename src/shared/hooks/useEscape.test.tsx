// @vitest-environment jsdom
import { cleanup, fireEvent, render } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { useEscape } from './useEscape'

import type { UseEscapeOptions } from './useEscape'

function Probe({ onEscape, ...opts }: UseEscapeOptions & { onEscape: (e: KeyboardEvent) => void }) {
  useEscape(onEscape, opts)
  return null
}

afterEach(cleanup)

describe('useEscape', () => {
  it('calls back on Escape and on no other key', () => {
    const spy = vi.fn()
    render(<Probe onEscape={spy} />)
    fireEvent.keyDown(window, { key: 'Enter' })
    expect(spy).not.toHaveBeenCalled()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('does nothing while disabled, and stops listening on unmount', () => {
    const spy = vi.fn()
    const { rerender, unmount } = render(<Probe onEscape={spy} enabled={false} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(spy).not.toHaveBeenCalled()
    rerender(<Probe onEscape={spy} enabled />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(spy).toHaveBeenCalledTimes(1)
    unmount()
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(spy).toHaveBeenCalledTimes(1)
  })

  it('reads the latest callback without listening twice', () => {
    const first = vi.fn()
    const second = vi.fn()
    const { rerender } = render(<Probe onEscape={first} />)
    rerender(<Probe onEscape={second} />)
    fireEvent.keyDown(window, { key: 'Escape' })
    expect(first).not.toHaveBeenCalled()
    expect(second).toHaveBeenCalledTimes(1)
  })

  it('listens on the document when asked, so it runs before window listeners', () => {
    const order: string[] = []
    const onWindow = () => order.push('window')
    window.addEventListener('keydown', onWindow)
    render(<Probe onEscape={() => order.push('document')} target="document" />)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    window.removeEventListener('keydown', onWindow)
    expect(order).toEqual(['document', 'window'])
  })

  it('in capture, can stop the key reaching a bubble listener', () => {
    const below = vi.fn()
    window.addEventListener('keydown', below)
    render(<Probe onEscape={e => e.stopPropagation()} capture />)
    fireEvent.keyDown(document.body, { key: 'Escape' })
    window.removeEventListener('keydown', below)
    expect(below).not.toHaveBeenCalled()
  })
})
