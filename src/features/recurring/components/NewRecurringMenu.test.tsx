// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter, useLocation } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { resetGuards } from '@/shared/lib/backGuard'

import NewRecurringMenu from './NewRecurringMenu'

beforeEach(() => resetGuards())
afterEach(cleanup)

function Where() {
  const { pathname, search } = useLocation()
  return <p data-testid="where">{pathname + search}</p>
}
const at = { left: 300, top: 20, right: 340, bottom: 60, width: 40, height: 40 }

describe('the + on Recurring', () => {
  it('asks what it is before the form opens', async () => {
    render(
      <MemoryRouter initialEntries={['/recurring']}>
        <NewRecurringMenu at={at as never} onClose={vi.fn()} />
      </MemoryRouter>,
    )
    await screen.findByRole('menu', { name: 'New recurring' })
    expect(screen.getAllByRole('menuitem').map(i => i.textContent)).toEqual(['Bill', 'Income', 'Transfer'])
  })

  it.each([
    ['Bill', '/recurring/new'],
    ['Income', '/recurring/new?type=income'],
    ['Transfer', '/recurring/new?type=transfer'],
  ])('%s opens its own form', async (label, path) => {
    render(
      <MemoryRouter initialEntries={['/recurring']}>
        <NewRecurringMenu at={at as never} onClose={vi.fn()} />
        <Where />
      </MemoryRouter>,
    )
    fireEvent.click(await screen.findByRole('menuitem', { name: label }))
    await waitFor(() => expect(screen.getByTestId('where').textContent).toBe(path))
  })
})
