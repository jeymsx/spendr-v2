import type { WishRow } from '@/types'

/**
 * What Ask Spendr says back: a sentence or two, and often a card of things
 * that can be done about it.
 *
 * Plain data, so an answer is tested without drawing it, and stays in the
 * conversation as it was when the ledger underneath it moves on.
 */

/** Something an answer offers to do. Nothing happens until it is pressed, and each can be taken back. */
export type Action =
  | { do: 'wish'; name: string; price: number; days: number }
  | { do: 'move-wish'; id: number; name: string; until: WishRow['coolUntil'] }
  | { do: 'goal'; name: string; target: number; by: string | null }
  | { do: 'limits'; limits: Array<{ category: string; to: number }> }
  /** Counts an account as one that is spent from. */
  | { do: 'count'; id: number; name: string }
  | { do: 'trip'; tag: string; start: string | null; end: string | null; budget: number }
  /** Leaves for a page; nothing is written. */
  | { do: 'open'; to: string }
  /** The add form, filled in. */
  | { do: 'form'; what: string; amount: number }
  /** Asks about smart reading, and asks the question again once it is on. */
  | { do: 'smart'; question: string }
  /** The same for advice, which needs smart reading too. */
  | { do: 'advice'; question: string }

export type Glyph = 'gift' | 'target' | 'receipt' | 'calendar' | 'card' | 'bag' | 'chart' | 'broom' | 'help'

/** One row with a button of its own. */
export interface Offer {
  id: string
  icon: Glyph
  title: string
  note: string
  /** What the button says. */
  label: string
  action: Action
  /** What the row says once it is done. Not for an action that leaves the page. */
  done?: { title: string; note: string }
}

/** One of several changes made together, each with a tick. */
export interface Change {
  category: string
  /** "Usually ₱8,100" */
  note: string
  from: number
  to: number
}

/** A fact with a figure, that opens the page behind it. */
export interface Fact {
  id: string
  title: string
  note?: string
  value?: string
  /** Draws the category's own tile. */
  category?: string
  icon?: Glyph
  to?: string
}

export type Card =
  | { kind: 'offers'; offers: Offer[] }
  | { kind: 'changes'; changes: Change[] }
  /** Figures, and what can be done about them under it. */
  | { kind: 'facts'; facts: Fact[]; more?: { label: string; to: string }; offers?: Offer[] }
  /** Read into entries by the same reader as quick log, and logged from here. */
  | { kind: 'log'; text: string }

export interface Answer {
  /** `**₱4,200**` is drawn bold and never breaks across lines. */
  say: string
  card?: Card
  /** One more line, under the card. */
  after?: string
  /** What to ask next, offered as chips. */
  next?: string[]
  /** Good news, for the wallet's face. */
  glad?: boolean
}
