import { localDateStr } from '@/features/logging/lib/terms'

/** A day, YYYY-MM-DD, in the words this sheet uses. */
const at = (day: string) => new Date(`${day}T00:00:00`)

const otherYear = (d: Date, now: Date) => (d.getFullYear() === now.getFullYear() ? undefined : ('numeric' as const))

/** "Dec 16", with its year in another one. */
export const shortDay = (day: string, now = new Date()) =>
  at(day).toLocaleDateString('en-PH', { month: 'short', day: 'numeric', year: otherYear(at(day), now) })

/** "Thu, Dec 17". */
export const longDay = (day: string, now = new Date()) =>
  at(day).toLocaleDateString('en-PH', {
    weekday: 'short',
    month: 'short',
    day: 'numeric',
    year: otherYear(at(day), now),
  })

export const daysAgo = (n: number, now = new Date()) =>
  localDateStr(new Date(now.getFullYear(), now.getMonth(), now.getDate() - n))
