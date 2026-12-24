import { formatWhole } from '@/shared/lib/money/currency'
import { getBaseCurrency } from '@/shared/lib/money/money'

/** An amount in an answer: whole, since centavos are noise in a sentence. */
export const money = (v: number, currency?: string | null): string =>
  formatWhole(Math.abs(v) < 0.5 ? 0 : v, currency ?? getBaseCurrency())

/** Offered on an empty page, and again when a question was not understood. */
export const STARTERS = ['What can I spend today?', 'Can I save more?', 'Where did my salary go?']

/** The same, bold. */
export const bold = (v: number, currency?: string | null): string => `**${money(v, currency)}**`

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`

/** "How much are the shoes?", "How much is the bag?" */
export const priceOf = (what: string): string =>
  what ? `How much ${/[^s]s$/i.test(what) ? 'are' : 'is'} the ${what.toLowerCase()}?` : 'How much is it?'

const SMALL = ['no', 'one', 'two', 'three', 'four', 'five', 'six']
/** "two": a small count in a sentence. */
export const count = (n: number): string => SMALL[n] ?? String(n)

export const sentence = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1)

/** "Food", "Food and Transpo", "Food, Transpo and Bills". */
export function listed(names: readonly string[]): string {
  if (names.length < 2) return names[0] ?? ''
  return `${names.slice(0, -1).join(', ')} and ${names[names.length - 1]}`
}

/** "Dec 26", "Dec 26 to 28", "Dec 30 to Jan 2", from YYYY-MM-DD. */
export function daysWords(start: string, end: string): string {
  const at = (d: string) => new Date(`${d}T12:00:00`)
  const words = (d: string) => at(d).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  if (start === end) return words(start)
  return start.slice(0, 7) === end.slice(0, 7)
    ? `${words(start)} to ${Number(end.slice(8))}`
    : `${words(start)} to ${words(end)}`
}
