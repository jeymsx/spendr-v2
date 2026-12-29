// @vitest-environment jsdom
/**
 * A second account at a bank you already use.
 *
 * Picking the bank was also naming the account, so GoTyme could be picked once
 * and never again. The bank is one answer now and the name another, and only
 * the name has to be new.
 */
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import type { Account } from '@/types'

let held: Array<Partial<Account>> = []
const create = vi.fn(async (..._a: unknown[]) => 1)

vi.mock('@/shared/hooks/useTable', () => ({ useTable: () => held }))
vi.mock('@/db/db', () => ({ default: {}, UNSYNCED: 0 }))
vi.mock('@/db/accountWrites', () => ({ createCard: vi.fn(), createInvestment: vi.fn() }))
vi.mock('@/features/accounts/lib/accountRow', async original => ({
  ...(await original<object>()),
  createAccount: (...a: unknown[]) => create(...a),
}))
vi.mock('@/shared/providers/ToastContext', () => ({ useToast: () => ({ showToast: vi.fn() }) }))
vi.mock('@/shared/components/CurrencyPickerSheet', () => ({ default: () => null }))

const { default: AccountNew } = await import('./AccountNew')

const goTyme = { id: 1, name: 'GoTyme', type: 'bank', balance: 0, currency: 'PHP' }

beforeEach(() => {
  held = [goTyme]
  create.mockClear()
  vi.stubGlobal('scrollTo', vi.fn())
  HTMLElement.prototype.scrollIntoView = vi.fn()
  HTMLElement.prototype.scrollTo = vi.fn() as never
})
afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const open = () =>
  render(
    <MemoryRouter>
      <AccountNew />
    </MemoryRouter>,
  )
const press = (name: string | RegExp) => fireEvent.click(screen.getByRole('button', { name }))
const nameField = () => screen.getByLabelText<HTMLInputElement>('Account name')

describe('New account', () => {
  it('lets a bank you already use be picked, and asks for a name of its own', () => {
    open()
    press('GoTyme')
    const next = screen.getByRole<HTMLButtonElement>('button', { name: 'Continue' })
    expect(next.disabled).toBe(false)
    fireEvent.click(next)
    expect(nameField().value).toBe('')
    expect(screen.getByText(/You already have an account called GoTyme/)).toBeTruthy()
    // Nothing is wrong until there is something to be wrong.
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('names a first account at a bank after the bank', () => {
    open()
    press('BPI')
    press('Continue')
    expect(nameField().value).toBe('BPI')
    expect(screen.queryByRole('switch')).toBeNull()
  })

  it('refuses a name another account has, on the step where it is typed', () => {
    open()
    press('BPI')
    press('Continue')
    fireEvent.change(nameField(), { target: { value: 'go\u200BTYME' } })
    press('Continue')
    expect(screen.getByRole('alert').textContent).toMatch(/already have an account/)
    expect(nameField()).toBeTruthy()
  })

  it('saves the bank and the name apart, under the account at that bank when asked to', async () => {
    open()
    press('GoTyme')
    press('Continue')
    fireEvent.change(nameField(), { target: { value: 'Travel Fund' } })
    fireEvent.click(screen.getByRole('switch', { name: 'Add under GoTyme' }))
    press('Continue')
    press('Add account')
    await waitFor(() => expect(create).toHaveBeenCalled())
    expect(create.mock.calls[0][0]).toMatchObject({ name: 'Travel Fund', bank: 'GoTyme', parentName: 'GoTyme' })
  })

  it('lets go of the bank picked when another is typed, even with its tile filtered out', () => {
    open()
    press('GCash')
    press('Banks')
    fireEvent.change(screen.getByPlaceholderText('Search banks, or type another'), { target: { value: 'Town Coop' } })
    press('Continue with “Town Coop”')
    expect(nameField().value).toBe('Town Coop')
  })

  it('takes a bank that is not on the list, and one typed in full as the tile it is', () => {
    open()
    const search = screen.getByPlaceholderText('Search banks, or type another')
    fireEvent.change(search, { target: { value: 'Town Coop' } })
    press(/Town Coop/)
    expect(nameField().value).toBe('Town Coop')
    cleanup()
    open()
    fireEvent.change(screen.getByPlaceholderText('Search banks, or type another'), { target: { value: 'gotyme' } })
    press(/^Continue/)
    expect(screen.getByText(/You already have an account called GoTyme/)).toBeTruthy()
  })
})
