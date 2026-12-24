/** @vitest-environment jsdom */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ListRow from './ListRow'

afterEach(cleanup)

describe('ListRow', () => {
  it('is a button only when it can be pressed', () => {
    const onClick = vi.fn()
    const { rerender } = render(<ListRow title="Rent" />)
    expect(screen.queryByRole('button')).toBeNull()
    rerender(<ListRow title="Rent" onClick={onClick} />)
    fireEvent.click(screen.getByRole('button', { name: 'Rent' }))
    expect(onClick).toHaveBeenCalledOnce()
  })

  it('is 48px for one line of words, and 64 with a tile or a second line', () => {
    const height = (el: HTMLElement) => /min-h-\d+/.exec(el.className)?.[0]
    const { container, rerender } = render(<ListRow title="Rent" />)
    const row = () => container.firstElementChild as HTMLElement
    expect(height(row())).toBe('min-h-12')
    rerender(<ListRow title="Rent" sub="Monthly" />)
    expect(height(row())).toBe('min-h-16')
    rerender(<ListRow title="Rent" tile={<i />} />)
    expect(height(row())).toBe('min-h-16')
  })

  it('draws nothing for what is missing, and keeps a zero', () => {
    const { container, rerender } = render(<ListRow title="Rent" sub="" value={null} note={undefined} />)
    expect(container.textContent).toBe('Rent')
    rerender(<ListRow title="Notes" value={0} />)
    expect(container.textContent).toBe('Notes0')
  })

  it('puts the end with fewer lines in the middle of the other', () => {
    const { container, rerender } = render(<ListRow title="November" value="₱90" note="+₱5" />)
    const centred = () => (container.querySelector('.min-w-0.flex-1') as HTMLElement).firstElementChild!.className
    expect(centred()).toContain('items-center')
    rerender(<ListRow title="November" sub="So far" value="₱90" />)
    expect(centred()).toContain('items-center')
    // Two lines at both ends share them, and so does one at each.
    rerender(<ListRow title="November" sub="So far" value="₱90" note="+₱5" />)
    expect(centred()).toContain('items-baseline')
    expect(container.textContent).toBe('November₱90So far+₱5')
    rerender(<ListRow title="November" value="₱90" />)
    expect(centred()).toContain('items-baseline')
    // Words that run on for lines: the time stays by the first.
    rerender(<ListRow title="November" sub="So far" subLines="all" value="9:41" align="top" />)
    expect(centred()).toContain('items-baseline')
  })

  it('says which one is picked', () => {
    const { rerender } = render(<ListRow title="PHP" picked={false} onClick={() => {}} />)
    expect(screen.getByRole('button').getAttribute('aria-pressed')).toBe('false')
    rerender(<ListRow title="PHP" role="radio" picked onClick={() => {}} />)
    expect(screen.getByRole('radio').getAttribute('aria-checked')).toBe('true')
  })

  it('cannot be pressed while it is busy or disabled', () => {
    const onClick = vi.fn()
    const { rerender } = render(<ListRow title="Rent" busy onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    rerender(<ListRow title="Rent" disabled onClick={onClick} />)
    fireEvent.click(screen.getByRole('button'))
    expect(onClick).not.toHaveBeenCalled()
  })

  it('keeps the row, its tile and its action apart', () => {
    const row = vi.fn()
    const tile = vi.fn()
    const pay = vi.fn()
    render(
      <ListRow
        title="Rent"
        tile={<i />}
        onTile={tile}
        tileLabel="Change category"
        onClick={row}
        action={
          <button type="button" onClick={pay}>
            Pay
          </button>
        }
      />,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Pay' }))
    expect([row, tile, pay].map(f => f.mock.calls.length)).toEqual([0, 0, 1])
    fireEvent.click(screen.getByRole('button', { name: 'Change category' }))
    expect([row, tile, pay].map(f => f.mock.calls.length)).toEqual([0, 1, 1])
    fireEvent.click(screen.getByRole('button', { name: 'Rent' }))
    expect([row, tile, pay].map(f => f.mock.calls.length)).toEqual([1, 1, 1])
  })
})
