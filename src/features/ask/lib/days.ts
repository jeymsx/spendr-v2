import { toDateInput } from '@/shared/lib/txDate'

/** Days ahead, as somebody planning would write them. Quick log's reader looks back; this one looks forward. */
export interface DaysAhead {
  /** YYYY-MM-DD */
  start: string
  end: string
  /** The words that said it, to take out of what is left. */
  raw: string
}

const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
const MONTH =
  '(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)'
const DAY = '(\\d{1,2})(?:st|nd|rd|th)?(?![\\d,.]*\\d)'
const TO = '\\s*(?:-|–|to|until|til|hanggang)\\s*'
const SPAN = new RegExp(`\\b${MONTH}\\.?\\s*${DAY}(?:${TO}(?:${MONTH}\\.?\\s*)?${DAY})?`, 'i')

const WEEK = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat']
const WEEKDAY = /\b(?:this |on |next )?(sun|mon|tues?|wed(?:nes)?|thu(?:rs)?|fri|sat(?:ur)?)(?:day)?\b/i

const plus = (d: Date, n: number) => new Date(d.getFullYear(), d.getMonth(), d.getDate() + n)
const monthOf = (word: string) => MONTHS.indexOf(word.slice(0, 3).toLowerCase())

/** The day itself, or null for one that does not exist: "feb 30". */
function real(year: number, month: number, day: number): Date | null {
  const d = new Date(year, month, day)
  return d.getMonth() === month && d.getDate() === day ? d : null
}

/**
 * The days a plan is for, or null when it names none.
 *
 * Without a year it is the next time that day comes round, so in December
 * "jan 3" is a week away and not last winter. A weekend that has started is
 * from today.
 */
export function readAhead(text: string, now: Date): DaysAhead | null {
  const today = plus(now, 0)
  const of = (start: Date, end: Date, raw: string): DaysAhead => ({
    start: toDateInput(start),
    end: toDateInput(end),
    raw,
  })

  const span = SPAN.exec(text)
  if (span) {
    const m1 = monthOf(span[1])
    const m2 = span[3] ? monthOf(span[3]) : m1
    const year = today.getFullYear()
    for (const y of [year, year + 1]) {
      const start = real(y, m1, Number(span[2]))
      const end = span[4] ? real(m2 < m1 ? y + 1 : y, m2, Number(span[4])) : start
      if (!start || !end || end < start) return null
      // Under way counts: "dec 23 to 27" on the 24th is this one.
      if (end >= today) return of(start, end, span[0])
    }
  }

  const weekend = /\b(?:(this|next|ngayong|sa susunod na)\s+)?weekend\b/i.exec(text)
  if (weekend) {
    const day = today.getDay()
    // Sunday belongs to the weekend that is ending.
    const saturday = plus(today, day === 0 ? -1 : 6 - day)
    const from = /next|susunod/i.test(weekend[1] ?? '') ? plus(saturday, 7) : saturday
    return of(from < today ? today : from, plus(from, 1), weekend[0])
  }

  const near = /\b(today|ngayon|tonight|mamaya|tomorrow|bukas)\b/i.exec(text)
  if (near) {
    const day = /tomorrow|bukas/i.test(near[1]) ? plus(today, 1) : today
    return of(day, day, near[0])
  }

  const weekday = WEEKDAY.exec(text)
  if (weekday) {
    const ahead = (WEEK.indexOf(weekday[1].slice(0, 3).toLowerCase()) - today.getDay() + 7) % 7 || 7
    const day = plus(today, ahead)
    return of(day, day, weekday[0])
  }
  return null
}

/** The month something is wanted by: "by june", "before march 15". YYYY-MM-DD, or null. */
export function readBy(text: string, now: Date): { by: string; raw: string } | null {
  const m = new RegExp(`\\b(?:by|before|bago mag)\\s+${MONTH}(?:\\s+${DAY})?(?:\\s+(20\\d\\d))?`, 'i').exec(text)
  if (!m) return null
  const month = monthOf(m[1])
  const day = m[2] ? Number(m[2]) : 1
  const year = m[3] ? Number(m[3]) : now.getFullYear()
  let on = real(year, month, day)
  if (on && !m[3] && on <= now) on = real(year + 1, month, day)
  return on ? { by: toDateInput(on), raw: m[0] } : null
}
