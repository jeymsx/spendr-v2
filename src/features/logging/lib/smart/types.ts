/** What goes to spendr-ai and what comes back (supabase/functions/spendr-ai/index.ts). */

export interface SentLine {
  line: number
  text: string
}

/** One entry as the function sends it. Every field is checked again before it is used. */
export interface SentEntry {
  line: number
  type: 'expense' | 'income' | 'transfer'
  what: string
  amount: number | null
  category: string | null
  account: string | null
  to: string | null
  date: string | null
  unsure: string | null
}

export interface Heard {
  text: string
}

/** What it takes at once; more is refused as too long. */
export const MAX_LINES = 40
export const MAX_LINE = 200
export const MAX_NAMES = 120
