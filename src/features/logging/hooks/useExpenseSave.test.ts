// @vitest-environment jsdom
import { renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it, vi } from 'vitest'

import type { ExpenseSaveInput } from './useExpenseSave'

/**
 * A split is saved by its parts, so an amount changed after splitting saved
 * the old total: ₱500 split two ways, corrected to ₱800, went in as ₱500.
 */

vi.mock('@/db/txHelpers', () => ({
  checkOverdraw: async () => null,
  saveTemplate: vi.fn(),
  updateTransaction: vi.fn(),
}))
vi.mock('@/db/wishes', () => ({ markBought: vi.fn() }))
vi.mock('@/features/logging/lib/expenseSave', () => ({
  buildExpenseRows: vi.fn(),
  hasSameDayDup: async () => false,
  openReceivables: vi.fn(),
  postExpenseRows: vi.fn(),
  postSplitWithReceivables: vi.fn(),
}))

const { useExpenseSave } = await import('./useExpenseSave')

const setDivideOpen = vi.fn()
const setShowConfirm = vi.fn()

const press = async (over: Partial<ExpenseSaveInput>) => {
  const input = {
    isEdit: false,
    editTx: null,
    amount: 500,
    description: 'Lunch',
    date: '2026-01-05',
    category: { name: 'Food' },
    account: { name: 'Cash', type: 'cash' },
    splitLegs: [
      { category: 'Food', amount: 300 },
      { category: 'Gifts', amount: 200 },
    ],
    dividedOf: 500,
    setDivideOpen,
    setShowConfirm,
    people: null,
    skipConfirm: false,
    showToast: vi.fn(),
    setCatError: vi.fn(),
    setAcctError: vi.fn(),
    setOverdraw: vi.fn(),
    setDupWarning: vi.fn(),
    setSaving: vi.fn(),
    ...over,
  } as unknown as ExpenseSaveInput
  const { result } = renderHook(() => useExpenseSave(input))
  await result.current.onConfirmPress()
}

beforeEach(() => vi.clearAllMocks())

describe('an amount changed after it was split', () => {
  it('goes back to the split instead of saving parts that do not add up', async () => {
    await press({ amount: 800 })
    expect(setDivideOpen).toHaveBeenCalledWith(true)
    expect(setShowConfirm).not.toHaveBeenCalled()
  })

  it('goes on when the amount is the one that was split, or nothing was', async () => {
    await press({})
    await press({ amount: 800, splitLegs: null, dividedOf: null })
    expect(setShowConfirm).toHaveBeenCalledTimes(2)
    expect(setDivideOpen).not.toHaveBeenCalled()
  })
})
