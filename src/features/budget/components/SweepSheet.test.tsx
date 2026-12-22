// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { Account, Goal } from '@/types'

vi.mock('@/db/db', () => ({ default: {}, UNSYNCED: 0, SYNCED: 1, SYNCED_TABLES: [] }))
vi.mock('@/shared/hooks/useLiveQuery', () => ({
  useLiveQuery: <T,>(_q: unknown, _d: unknown, fallback: T) => fallback,
}))

const { default: SweepSheet } = await import('./SweepSheet')

afterEach(cleanup)

const accounts: Account[] = [
  { id: 1, name: 'Cash', type: 'cash', balance: 5000 },
  { id: 2, name: 'Travel fund', type: 'savings', balance: 100 },
  { id: 3, name: 'House fund', type: 'savings', balance: 200 },
  { id: 4, name: 'Stocks', type: 'investment', balance: 90000 },
]
const goals = [
  { id: 1, name: 'Japan trip', accounts: ['Travel fund'], target: 1000 },
  { id: 2, name: 'New house', accounts: ['House fund'], target: 1000 },
] as Goal[]

describe('SweepSheet', () => {
  /* The first goal came back the moment another was chosen, so the money could only ever go to it. */
  it('sweeps to the goal you choose, from money you can spend', () => {
    const onSweep = vi.fn()
    render(
      <SweepSheet
        open
        onClose={() => {}}
        total={300}
        monthLabel="November"
        goals={goals}
        accounts={accounts}
        onSweep={onSweep}
      />,
    )
    fireEvent.click(screen.getByText('New house'))
    fireEvent.click(screen.getByRole('button', { name: /^move/i }))
    const sent = onSweep.mock.calls[0][0]
    expect(sent.goal.name).toBe('New house')
    expect(sent.to.name).toBe('House fund')
    expect(sent.from.name).toBe('Cash')
  })
})
