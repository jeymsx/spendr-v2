// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import DupWarningSheet from './DupWarningSheet'
import OverdrawWarningSheet from './OverdrawWarningSheet'

/** Two quick taps on "Save anyway" ran the save twice, which posted the payment twice. */
describe('Save anyway', () => {
  beforeEach(() => {
    vi.useFakeTimers()
  })
  afterEach(() => {
    cleanup()
    vi.useRealTimers()
  })
  const twice = () => {
    const button = screen.getByRole('button', { name: 'Save anyway' })
    fireEvent.click(button)
    fireEvent.click(button)
    vi.advanceTimersByTime(1000)
  }

  it('saves once from the overdraw warning', () => {
    const save = vi.fn()
    render(
      <OverdrawWarningSheet open onClose={() => {}} onSaveAnyway={save} accountName="Cash" balance={10} amount={20} />,
    )
    twice()
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('saves once from the duplicate warning', () => {
    const save = vi.fn()
    render(<DupWarningSheet open onClose={() => {}} onSaveAnyway={save} amount={20} type="expense" />)
    twice()
    expect(save).toHaveBeenCalledTimes(1)
  })
})
