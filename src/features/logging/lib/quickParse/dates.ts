/** Days written out: "dec 17", "17 Dec", "12/17", "Dec 16-17". Part of features/logging/lib/quickParse.ts. */

/** A month by name, as a pattern. Whole names only: "marikina" is not March. */
export const MONTH =
  '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const NAMES = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const monthOf = (name: string) => NAMES.indexOf(name.slice(0, 3).toLowerCase())

const TO = String.raw`\s*(?:-|–|&|to|and|,)\s*`
const ORD = '(?:st|nd|rd|th)?'
const YEAR = String.raw`(?:,?\s*(20\d\d))?`
const NOT_MORE = String.raw`(?![\d.,]*\d)`

/** "dec 16", "dec 16-17", "dec 30 - jan 2". */
const MONTH_FIRST = new RegExp(
  String.raw`\b(${MONTH})\.?\s*(\d{1,2})${ORD}(?:${TO}(${MONTH})?\.?\s*(\d{1,2})${ORD})?${NOT_MORE}${YEAR}(?!\p{L})`,
  'iu',
)
/** "16 dec", "16-17 dec". */
const DAY_FIRST = new RegExp(
  String.raw`(?<![\d.,])(\d{1,2})${ORD}(?:${TO}(\d{1,2})${ORD})?\s*(${MONTH})\b\.?${YEAR}`,
  'iu',
)
/** "12/17", "12/17/26". Only when one of the two cannot be a month: "11/12" is two different days. And not a store open 24/7. */
const SLASHED = /(?<![\d/])(?!24\/7(?!\d))(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/

export const dayKey = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

export interface WrittenDays {
  /** Local days, YYYY-MM-DD, oldest first: one, or every day of a range. */
  days: string[]
  at: number
  raw: string
}

/** A range longer than this is a plan or a season, not days to choose from. */
const MOST_DAYS = 7

/**
 * The day or days a piece of text gives, or null.
 *
 * Without a year it is the last time that day came round: nothing here is
 * about the future, and in January "dec 28" was a week ago.
 */
export function readDays(text: string, today: Date): WrittenDays | null {
  const now = new Date(today)
  now.setHours(0, 0, 0, 0)

  const make = (m1: number, d1: number, m2: number, d2: number, year?: number) => {
    const real = (y: number, m: number, d: number) => {
      const date = new Date(y, m, d)
      return date.getMonth() === m && date.getDate() === d ? date : null
    }
    const y = year ?? now.getFullYear()
    let from = real(y, m1, d1)
    let to = real(m2 < m1 ? y + 1 : y, m2, d2)
    if (!year && from && from > now) {
      from = real(y - 1, m1, d1)
      to = real(m2 < m1 ? y : y - 1, m2, d2)
    }
    if (!from || !to || to < from) return null
    const days: string[] = []
    for (const d = new Date(from); d <= to && d <= now; d.setDate(d.getDate() + 1)) {
      days.push(dayKey(d))
      if (days.length > MOST_DAYS) return null
    }
    return days.length ? days : null
  }

  const a = MONTH_FIRST.exec(text)
  if (a) {
    const m1 = monthOf(a[1])
    const d1 = Number(a[2])
    const days = make(m1, d1, a[3] ? monthOf(a[3]) : m1, a[4] ? Number(a[4]) : d1, a[5] ? Number(a[5]) : undefined)
    if (days) return { days, at: a.index, raw: a[0] }
  }
  const b = DAY_FIRST.exec(text)
  if (b) {
    const m = monthOf(b[3])
    const d1 = Number(b[1])
    const days = make(m, d1, m, b[2] ? Number(b[2]) : d1, b[4] ? Number(b[4]) : undefined)
    if (days) return { days, at: b.index, raw: b[0] }
  }
  const c = SLASHED.exec(text)
  if (c) {
    const [x, y] = [Number(c[1]), Number(c[2])]
    if (x > 12 !== y > 12) {
      const [m, d] = x > 12 ? [y, x] : [x, y]
      const year = c[3] ? Number(c[3].length === 2 ? `20${c[3]}` : c[3]) : undefined
      const days = make(m - 1, d, m - 1, d, year)
      if (days) return { days, at: c.index, raw: c[0] }
    }
  }
  return null
}
