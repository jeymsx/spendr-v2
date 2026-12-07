// @vitest-environment jsdom
import { render, cleanup } from '@testing-library/react'
import { describe, it, expect, afterEach } from 'vitest'

import { GoalRing } from './Shared'

afterEach(cleanup)

const arcs = (c: HTMLElement) => [...c.querySelectorAll('circle[stroke-dasharray]')]

describe('GoalRing', () => {
  it('draws one arc up to 100%, with no second lap', () => {
    const { container } = render(<GoalRing pct={60} />)
    expect(arcs(container)).toHaveLength(1)
    expect(container.querySelector('mask')).toBeNull()
  })

  it('goes round again past 100%: a full first lap, the rest on top, a shadow at its tip', () => {
    const { container } = render(<GoalRing pct={150} size={100} stroke={10} />)
    const arc = arcs(container)[0]
    const c = Number(arc.getAttribute('stroke-dasharray'))
    // Half of the second lap is showing.
    expect(Number(arc.getAttribute('stroke-dashoffset'))).toBeCloseTo(c / 2, 5)
    expect(container.querySelector('mask')).not.toBeNull()
  })

  it('shows a whole second lap at exactly 200%, not an empty one', () => {
    const { container } = render(<GoalRing pct={200} />)
    expect(Number(arcs(container)[0].getAttribute('stroke-dashoffset'))).toBeCloseTo(0, 5)
  })
})
