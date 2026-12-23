// @vitest-environment jsdom
/**
 * The parts that replaced several hand-made ones each. What is pinned is what
 * the copies disagreed on: which one is chosen, what order things come in,
 * and that a day is written in words.
 */
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import ActionList from './ActionList'
import Chip from './Chip'
import DateField from './DateField'
import DragHandle from './DragHandle'
import RangePills from './RangePills'

afterEach(cleanup)

describe('Chip', () => {
  it('says whether it is on, and says nothing when it is only a button', () => {
    render(
      <>
        <Chip on>Food</Chip>
        <Chip on={false}>Rent</Chip>
        <Chip>Custom…</Chip>
      </>,
    )
    expect(screen.getByText('Food').getAttribute('aria-pressed')).toBe('true')
    expect(screen.getByText('Rent').getAttribute('aria-pressed')).toBe('false')
    expect(screen.getByText('Custom…').hasAttribute('aria-pressed')).toBe(false)
  })

  it('writes on the accent in the colour that can be read there', () => {
    render(<Chip on>Food</Chip>)
    expect(screen.getByText('Food').className).toContain('text-on-primary')
  })
})

describe('RangePills', () => {
  it('has one chosen, and hands over the one pressed', () => {
    const pick = vi.fn()
    render(
      <RangePills
        value="1m"
        onChange={pick}
        options={[
          { key: '7d', label: '7D' },
          { key: '1m', label: '1M' },
        ]}
      />,
    )
    const on = screen.getAllByRole('button').filter(b => b.getAttribute('aria-pressed') === 'true')
    expect(on.map(b => b.textContent)).toEqual(['1M'])
    fireEvent.click(screen.getByText('7D'))
    expect(pick).toHaveBeenCalledWith('7d')
  })
})

describe('DateField', () => {
  it('writes the day in words', () => {
    render(<DateField label="Due" value="2026-12-18" onChange={() => {}} />)
    expect(screen.getByText(/Dec/).textContent).toMatch(/Fri.*18.*2026/)
  })

  it('can go back to nothing only where nothing is allowed', () => {
    const set = vi.fn()
    const { rerender } = render(<DateField label="Due" value="2026-12-18" onChange={set} />)
    expect(screen.queryByText('Clear')).toBeNull()
    rerender(<DateField label="Due" value="2026-12-18" onChange={set} clearable />)
    fireEvent.click(screen.getByText('Clear'))
    expect(set).toHaveBeenCalledWith('')
  })
})

describe('ActionList', () => {
  it('has the delete last, in red, and does what was pressed', () => {
    const archive = vi.fn()
    const remove = vi.fn()
    render(
      <ActionList
        actions={[
          { label: 'Archive goal', icon: null, onSelect: archive },
          { label: 'Delete goal', icon: null, danger: true, onSelect: remove },
        ]}
      />,
    )
    const [first, last] = screen.getAllByRole('button')
    expect(first.textContent).toBe('Archive goal')
    expect(last.className).toContain('text-red-600')
    fireEvent.click(first)
    expect(archive).toHaveBeenCalledTimes(1)
    expect(remove).not.toHaveBeenCalled()
  })
})

describe('DragHandle', () => {
  it('says what it moves', () => {
    render(<DragHandle name="Food" />)
    expect(screen.getByRole('button', { name: 'Move Food' })).toBeTruthy()
  })
})
