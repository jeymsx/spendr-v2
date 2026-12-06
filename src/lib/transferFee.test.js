import { describe, it, expect } from 'vitest'
import { TRANSFER_FEE, isFeeOf, feeOf, feeDescription, isFormFeeDescription } from './transferFee'

const transfer = { type: 'transfer', fromAccount: 'BPI', toAccount: 'GCash', amount: 5000, date: '2026-12-01T03:00:00.000Z' }
const fee = { type: 'expense', category: TRANSFER_FEE, account: 'BPI', amount: 15, date: '2026-12-01T03:00:00.000Z' }

describe('isFeeOf', () => {
  it('links a fee to its transfer by category, account and moment', () => {
    expect(isFeeOf(fee, transfer)).toBe(true)
  })

  // A row that has been round the server comes back as +00:00, not Z.
  it('compares the moment as an instant, not as text', () => {
    expect(isFeeOf({ ...fee, date: '2026-12-01T03:00:00+00:00' }, transfer)).toBe(true)
  })

  it('is not fooled by a different moment, account, category or type', () => {
    expect(isFeeOf({ ...fee, date: '2026-12-01T03:00:01.000Z' }, transfer)).toBe(false)
    expect(isFeeOf({ ...fee, account: 'GCash' }, transfer)).toBe(false)
    expect(isFeeOf({ ...fee, category: 'Food' }, transfer)).toBe(false)
    expect(isFeeOf({ ...fee, type: 'inflow' }, transfer)).toBe(false)
  })

  it('needs a real transfer and a dated row', () => {
    expect(isFeeOf(fee, { ...transfer, type: 'expense' })).toBe(false)
    expect(isFeeOf(fee, null)).toBe(false)
    expect(isFeeOf(null, transfer)).toBe(false)
    expect(isFeeOf({ ...fee, date: 'not a date' }, { ...transfer, date: 'not a date' })).toBe(false)
    expect(isFeeOf({ ...fee, account: '' }, { ...transfer, fromAccount: '' })).toBe(false)
  })
})

describe('feeOf', () => {
  it('finds the fee among other rows', () => {
    const other = { ...fee, amount: 99, date: '2026-11-30T03:00:00.000Z' }
    expect(feeOf(transfer, [other, fee])).toBe(fee)
  })

  it('is null for no fee, no rows, or not a transfer', () => {
    expect(feeOf(transfer, [])).toBeNull()
    expect(feeOf(transfer, undefined)).toBeNull()
    expect(feeOf(transfer, /** @type {any} */ (null))).toBeNull()
    expect(feeOf({ ...transfer, type: 'expense' }, [fee])).toBeNull()
    expect(feeOf(null, [fee])).toBeNull()
  })
})

describe('fee descriptions', () => {
  it('writes what the form writes', () => {
    expect(feeDescription('BPI', 'GCash')).toBe('Transfer fee · BPI → GCash')
  })

  it('rewrites only a description the form wrote, or none', () => {
    expect(isFormFeeDescription(feeDescription('BPI', 'GCash'))).toBe(true)
    expect(isFormFeeDescription('')).toBe(true)
    expect(isFormFeeDescription(null)).toBe(true)
    expect(isFormFeeDescription(undefined)).toBe(true)
    expect(isFormFeeDescription('InstaPay to Mom')).toBe(false)
  })
})
