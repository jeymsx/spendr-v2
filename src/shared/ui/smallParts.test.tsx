/** @vitest-environment jsdom */
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import Count from './Count'
import StepBar from './StepBar'
import Tag from './Tag'
import TextButton from './TextButton'

afterEach(cleanup)

describe('Count', () => {
  it('draws nothing for none, and stops at 9+', () => {
    const { container, rerender } = render(<Count n={0} />)
    expect(container.textContent).toBe('')
    rerender(<Count n={9} />)
    expect(container.textContent).toBe('9')
    rerender(<Count n={10} />)
    expect(container.textContent).toBe('9+')
  })
})

describe('StepBar', () => {
  it('says which step you are on, however far off it is given', () => {
    const { rerender } = render(<StepBar at={1} count={4} label="Setup" />)
    const bar = () => screen.getByRole('progressbar', { name: 'Setup' })
    expect(bar().getAttribute('aria-valuenow')).toBe('2')
    expect(bar().children).toHaveLength(4)
    rerender(<StepBar at={9} count={4} label="Setup" />)
    expect(bar().getAttribute('aria-valuenow')).toBe('4')
    rerender(<StepBar at={-1} count={4} label="Setup" />)
    expect(bar().getAttribute('aria-valuenow')).toBe('1')
  })
})

describe('Tag and TextButton', () => {
  it('a tag is words, and a text button is a button that does not send a form', () => {
    render(
      <>
        <Tag tone="warn">Paused</Tag>
        <TextButton>Clear</TextButton>
      </>,
    )
    expect(screen.getByText('Paused')).toBeTruthy()
    expect(screen.getAllByRole('button')).toHaveLength(1)
    expect(screen.getByRole('button', { name: 'Clear' }).getAttribute('type')).toBe('button')
  })
})
