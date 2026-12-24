// @vitest-environment jsdom
import { render, screen, cleanup } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'

import type { Category, MetaRow, Recurring, Transaction } from '@/types'

/**
 * The Budget page's offer to keep last month's leftovers.
 *
 * Moving the money into a goal and dismissing the offer used to write the same
 * stamp, so a month whose leftovers had already been moved went on showing
 * "unspent last month, Keep it" - one tap from a second transfer of the same
 * money. What is pinned here is what each stamp shows: nothing yet decided,
 * the offer; dismissed, one quiet line; moved, nothing at all.
 *
 * The database is stood in for by the reads the page makes, over fixed rows,
 * and the page is mounted shallow as the smoke tests mount theirs.
 */

const now = new Date()
/** @param back months back from this one */
const inMonth = (back: number, day = 10) => new Date(now.getFullYear(), now.getMonth() - back, day, 12).toISOString()

const CATEGORIES: Category[] = [
  { id: 1, name: 'Groceries', type: 'expense', budget: 5000, color: '#10b981' },
  { id: 2, name: 'Salary', type: 'inflow', budget: 90000, color: '#2D9DFF' },
]
// Last month: 3,000 of Groceries' 5,000 spent, so 2,000 is left over.
const TXS: Transaction[] = [
  { id: 1, type: 'expense', category: 'Groceries', amount: 3000, date: inMonth(1), account: 'Cash' },
  { id: 2, type: 'expense', category: 'Groceries', amount: 100, date: inMonth(0, 1), account: 'Cash' },
]
const store: { rows: MetaRow[]; categories: Category[]; txs: Transaction[]; recurring: Recurring[] } = {
  rows: [],
  recurring: [],
  categories: CATEGORIES,
  txs: TXS,
}

vi.mock('@/db/db', () => ({
  default: {
    categories: { toArray: async () => store.categories },
    transactions: { toArray: async () => store.txs },
    recurring: { toArray: async () => store.recurring },
    meta: { toArray: async () => store.rows, put: async () => {} },
    goals: { toArray: async () => [] },
    trips: { toArray: async () => [] },
    accounts: { toArray: async () => [] },
  },
  UNSYNCED: 0,
  SYNCED: 1,
  SYNCED_TABLES: [],
}))
vi.mock('@/features/insights/hooks/useMoneyAllows', () => ({ default: () => null }))
vi.mock('@/db/txHelpers', () => ({ postCardPayment: async () => {} }))
vi.mock('@/shared/providers/ThemeContext', () => ({
  useTheme: () => ({ theme: 'light', accentColor: '#2D9DFF' }),
  useIsDark: () => false,
}))
vi.mock('@/shared/providers/ToastContext', () => ({
  useToast: () => ({ showToast: () => {}, dismiss: () => {} }),
}))
vi.mock('@/shared/hooks/useLiveQuery', async () => {
  const { useEffect, useState } = await import('react')
  return {
    useLiveQuery: <T,>(querier: () => Promise<T>, _deps?: unknown, initial?: T) => {
      const [value, setValue] = useState<T | undefined>(initial)
      // Read once, on mount: the rows here do not change while a test runs.
      /* eslint-disable react-hooks/exhaustive-deps */
      useEffect(() => {
        querier().then(setValue)
      }, [])
      /* eslint-enable react-hooks/exhaustive-deps */
      return value
    },
  }
})

const { default: Budget } = await import('./Budget')
const { sweptKey, prevMonth, monthKey } = await import('@/features/budget/lib/rollover')

const lastMonth = prevMonth(monthKey(now))
/** @param value the stamp for last month, or none */
const stamp = (value?: unknown): MetaRow[] => (value === undefined ? [] : [{ key: sweptKey(lastMonth), value }])
const renderPage = () =>
  render(
    <MemoryRouter>
      <Budget />
    </MemoryRouter>,
  )

beforeEach(() => {
  store.rows = []
  store.categories = CATEGORIES
  store.txs = TXS
  store.recurring = []
})
afterEach(cleanup)

describe("last month's leftovers", () => {
  it('offers them while nothing has been decided', async () => {
    store.rows = stamp()
    renderPage()
    expect(await screen.findByText(/Move it into a goal/)).toBeTruthy()
    expect(screen.getByRole('button', { name: 'Dismiss' })).toBeTruthy()
    expect(screen.getAllByText(/unspent last month/)).toHaveLength(1)
  })

  /** One quiet line that still opens the sheet. */
  it('keeps one quiet line after a dismissal', async () => {
    store.rows = stamp('dismissed')
    renderPage()
    expect(await screen.findByText(/unspent last month/)).toBeTruthy()
    expect(screen.getByRole('button', { name: /Keep it/ })).toBeTruthy()
    expect(screen.queryByText(/Move it into a goal/)).toBeNull()
  })

  /** The bug: this line stayed, and a second tap moved the same money again. */
  it('shows nothing once the money has been moved', async () => {
    store.rows = stamp('moved')
    renderPage()
    await screen.findByText('By category')
    expect(screen.queryByText(/unspent last month/)).toBeNull()
    expect(screen.queryByText(/Move it into a goal/)).toBeNull()
    expect(screen.queryByRole('button', { name: /Keep it/ })).toBeNull()
  })

  /** What the page wrote before the two were told apart, for both: read as moved. */
  it('reads an old stamp as moved, so it cannot offer the money twice', async () => {
    store.rows = stamp(true)
    renderPage()
    await screen.findByText('By category')
    expect(screen.queryByText(/unspent last month/)).toBeNull()
    expect(screen.queryByText(/Move it into a goal/)).toBeNull()
  })
})

describe('a limit that is there for a bill', () => {
  const rent: Category = { id: 3, name: 'Rent', type: 'expense', budget: 12000 }
  const paid: Transaction = { id: 3, type: 'expense', category: 'Rent', amount: 12000, date: inMonth(0, 1) }

  /** The bug: rent wore a warning for being paid. */
  it('says paid in full, with no warning, under what is still being spent from', async () => {
    store.categories = [rent, ...CATEGORIES]
    store.txs = [paid, ...TXS]
    store.recurring = [
      {
        id: 1,
        name: 'Rent',
        type: 'expense',
        amount: 12000,
        category: 'Rent',
        frequency: 'monthly',
        nextDate: '2027-01-01',
        active: true,
      },
    ]
    renderPage()
    expect(await screen.findByText('Paid in full')).toBeTruthy()
    expect(screen.queryByText('Close to the limit')).toBeNull()
    const names = screen.getAllByText(/^(Rent|Groceries)$/, { selector: 'p' }).map(p => p.textContent)
    expect(names).toEqual(['Groceries', 'Rent'])
  })

  it('still warns when no bill explains it', async () => {
    store.categories = [rent]
    store.txs = [paid]
    renderPage()
    expect(await screen.findByText('Close to the limit')).toBeTruthy()
  })
})

describe('the empty state', () => {
  it('sends you to the limits themselves, not the settings index', async () => {
    store.categories = [{ id: 1, name: 'Groceries', type: 'expense', budget: 0 }]
    renderPage()
    const link = await screen.findByRole('link', { name: 'Set a budget' })
    expect(link.getAttribute('href')).toBe('/settings/budgets')
  })
})

describe('an inflow category that holds a budget', () => {
  /** The bug: its 90,000 was added to every total and listed beside the real limits. */
  it('is not a limit: it is not listed, and not counted', async () => {
    renderPage()
    await screen.findByText('By category')
    expect(screen.getByText('Groceries', { selector: 'p' })).toBeTruthy()
    expect(screen.queryByText('Salary')).toBeNull()
    // The month's limit is Groceries' 5,000 alone.
    expect(screen.getByText(/5,000.* limit/)).toBeTruthy()
  })

  it('leaves the empty state when it is the only budget there is', async () => {
    store.categories = [{ id: 2, name: 'Salary', type: 'inflow', budget: 90000 }]
    renderPage()
    expect(await screen.findByText('No budgets set')).toBeTruthy()
  })
})
