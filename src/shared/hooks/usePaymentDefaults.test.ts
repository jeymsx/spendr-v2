// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { useAccountChoice, useOpeningAmount } from './usePaymentDefaults'

import type { Account } from '@/types'

const cash: Account = { id: 1, name: 'Cash', type: 'cash', balance: 500 }
const bank: Account = { id: 2, name: 'Bank', type: 'savings', balance: 9000 }

describe('useOpeningAmount', () => {
  const setup = () =>
    renderHook(({ open, due }) => useOpeningAmount(open, due), { initialProps: { open: true, due: 1000 } })

  it('follows what is owed until it is typed over', () => {
    const { result, rerender } = setup()
    expect(result.current[0]).toBe('1,000')
    rerender({ open: true, due: 1200 })
    expect(result.current[0]).toBe('1,200')
    act(() => result.current[1]('300'))
    rerender({ open: true, due: 1300 })
    expect(result.current[0]).toBe('300')
  })

  it('starts over the next time it opens', () => {
    const { result, rerender } = setup()
    act(() => result.current[1]('300'))
    rerender({ open: false, due: 1000 })
    rerender({ open: true, due: 1000 })
    expect(result.current[0]).toBe('1,000')
  })
})

describe('useAccountChoice', () => {
  const setup = (preferred?: string) =>
    renderHook(({ open, options }) => useAccountChoice(open, options, preferred), {
      initialProps: { open: true, options: [cash, bank] },
    })

  it('starts on the fullest, or on the one asked for', () => {
    expect(setup().result.current[0]).toBe(bank)
    expect(setup('Cash').result.current[0]).toBe(cash)
  })

  it('keeps the one you chose when the accounts change under it, with its new balance', () => {
    const { result, rerender } = setup()
    act(() => result.current[1](cash))
    const now = { ...cash, balance: 450 }
    rerender({ open: true, options: [now, { ...bank }] })
    expect(result.current[0]).toBe(now)
  })

  it('chooses again when that account is gone, and the next time it opens', () => {
    const { result, rerender } = setup()
    act(() => result.current[1](cash))
    rerender({ open: true, options: [bank] })
    expect(result.current[0]).toBe(bank)
    rerender({ open: true, options: [cash, bank] })
    act(() => result.current[1](cash))
    rerender({ open: false, options: [cash, bank] })
    rerender({ open: true, options: [cash, bank] })
    expect(result.current[0]).toBe(bank)
  })
})
