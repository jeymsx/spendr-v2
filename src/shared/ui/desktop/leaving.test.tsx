// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react'
import { useState } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import Dialog from './Dialog'
import Drawer from './Drawer'
import Popover, { MenuItem } from './Popover'

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  cleanup()
  vi.useRealTimers()
  document.documentElement.classList.remove('web')
})

const later = (ms: number) => act(() => void vi.advanceTimersByTime(ms))

describe('Popover, leaving', () => {
  const show = () =>
    render(
      <Popover role="menu" label="More" trigger={<button type="button">More</button>}>
        <MenuItem onSelect={() => {}}>Archive</MenuItem>
      </Popover>,
    )
  const press = () => fireEvent.click(screen.getByText('More'))
  const panel = () => document.querySelector<HTMLElement>('.d-pop')

  it('is drawn a moment longer, out of reach, then is gone', () => {
    show()
    press()
    expect(panel()?.dataset.leaving).toBeUndefined()
    press()
    expect(panel()?.dataset.leaving).toBe('')
    expect(screen.queryByRole('menu')).toBeNull()
    later(200)
    expect(panel()).toBeNull()
  })

  it('is the same panel when it is opened again on the way', () => {
    show()
    press()
    const first = panel()
    press()
    later(60)
    press()
    expect(panel()).toBe(first)
    // The timer that would have taken it away is off.
    later(500)
    expect(panel()).toBe(first)
    expect(panel()?.dataset.leaving).toBeUndefined()
  })

  it('gives the focus back as it starts to leave', () => {
    show()
    const trigger = screen.getByText('More')
    press()
    act(() => screen.getByRole('menuitem').focus())
    fireEvent.keyDown(screen.getByRole('menuitem'), { key: 'Escape' })
    expect(document.activeElement).toBe(trigger)
  })
})

describe('Dialog, leaving', () => {
  function Ask() {
    const [name, setName] = useState<string | null>(null)
    return (
      <>
        <button type="button" onClick={() => setName('Food')}>
          Ask
        </button>
        <Dialog open={!!name} onClose={() => setName(null)} title={name ? `Delete ${name}?` : 'Delete?'}>
          <p>{name ? 'Its rows stay.' : 'Nothing picked'}</p>
        </Dialog>
      </>
    )
  }

  it('keeps its words though what it asked about is gone', () => {
    render(<Ask />)
    fireEvent.click(screen.getByText('Ask'))
    expect(screen.getByRole('dialog', { name: 'Delete Food?' })).toBeTruthy()
    fireEvent.keyDown(document.body, { key: 'Escape' })
    const box = document.querySelector<HTMLElement>('.d-modal')
    expect(box?.dataset.leaving).toBe('')
    expect(box?.textContent).toBe('Delete Food?Its rows stay.')
    later(200)
    expect(document.querySelector('.d-modal')).toBeNull()
  })
})

describe('Drawer, taken off the page', () => {
  const panel = () =>
    render(
      <Drawer open onClose={() => {}} label="New account">
        <p>A form</p>
      </Drawer>,
    )

  it('is put back to be seen leaving, and then takes itself away', async () => {
    document.documentElement.classList.add('web')
    let end = () => {}
    const animate = vi.fn(() => ({ finished: new Promise<void>(r => (end = r)) }))
    Object.assign(HTMLElement.prototype, { animate })
    try {
      const { unmount } = panel()
      unmount()
      await act(async () => {})
      const left = document.querySelector<HTMLElement>('.d-drawer')
      expect(left?.getAttribute('aria-hidden')).toBe('true')
      expect(left?.style.pointerEvents).toBe('none')
      expect(animate).toHaveBeenCalledTimes(2)
      end()
      await act(async () => {})
      expect(document.querySelector('.d-drawer')).toBeNull()
    } finally {
      delete (HTMLElement.prototype as Partial<HTMLElement>).animate
    }
  })

  it('goes at once on a phone, which has no rules for it', async () => {
    const { unmount } = panel()
    unmount()
    await act(async () => {})
    expect(document.querySelector('.d-drawer')).toBeNull()
  })
})
