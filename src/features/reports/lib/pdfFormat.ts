import { getBaseCurrency } from '@/shared/lib/money/money'

/* The CODE, not the symbol, and that is not drift from shared/lib/money/money.ts - the
   note there says why. This renders with Helvetica, which has no peso glyph
   and no won, dong, baht or rupee one either, so a symbol would be a blank
   box in every row of a document people print.

   It was hardcoded to PHP until somebody had a dollar account. The code now
   comes from the row, and defaults to the ledger's own. */
const _numFmt = new Intl.NumberFormat('en-PH', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
export const fmt = (v?: number | null, code?: string | null) => {
  const n = v ?? 0
  const c = (code || getBaseCurrency()).toUpperCase()
  return (n < 0 ? '-' : '') + c + ' ' + _numFmt.format(Math.abs(n))
}

export const MONTH_NAMES = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
]
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/**
 * Which week of the month a day falls in, for the transaction list's groups.
 * @param {number} day
 */
export function getWeekGroup(day: number) {
  if (day <= 7) return 0
  if (day <= 14) return 1
  if (day <= 21) return 2
  return 3
}

/**
 * @param {number} group
 * @param {number} year
 * @param {number} month
 */
export function weekGroupLabel(group: number, year: number, month: number) {
  const monthName = MONTH_SHORT[month - 1]
  const daysInMonth = new Date(year, month, 0).getDate()
  const ranges = [
    [1, 7],
    [8, 14],
    [15, 21],
    [22, daysInMonth],
  ]
  const [s, e] = ranges[group]
  return `${monthName} ${s}–${e}`
}
