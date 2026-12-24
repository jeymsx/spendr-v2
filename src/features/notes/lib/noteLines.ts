import { bestAmount, amountSpots } from '@/features/logging/lib/quickParse/amounts'
import { readDays } from '@/features/logging/lib/quickParse/dates'
import { norm } from '@/features/logging/lib/quickParse/text'
import { readText } from '@/features/logging/lib/toLog/readText'

import type { ParseCtx } from '@/features/logging/lib/quickParse/text'
import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { NoteDoc } from '@/types'

/**
 * The lines of a note that look like money spent, found on this phone by the
 * free parser (features/logging/lib/toLog/readText.ts).
 *
 * Most notes are not about money, and a note about a meeting must never offer
 * to log "Room 205". So a line is taken by how sure it is:
 *
 *   sure    a number, and either a money mark, an account of yours, or a word
 *           this person files under a category: "jeep 26", "₱185 vitamins"
 *   maybe   a number and some words: "pasalubong 640", "room 205"
 *   bare    words that name a spend and no number: "LRT"
 *
 * Sure lines are always offered. The rest are offered only where the note
 * reads as a list of spending - its title says so, or most of it is sure - so
 * a list with one odd line in it is not left with a hole.
 */

export interface NoteText {
  /** Which line it is, counting every line of the note: docLines' own order. */
  line: number
  text: string
  /** Crossed out, or a checklist item nobody has ticked: not something spent. */
  out: boolean
  heading: boolean
}

const TEXTBLOCKS = new Set(['paragraph', 'heading', 'codeBlock'])

/** The lines, with what a plain-text copy of them (noteText.ts docLines) does not say. */
export function noteTexts(doc: NoteDoc | null | undefined): NoteText[] {
  const out: NoteText[] = []
  const walk = (node: NoteDoc, waiting: boolean) => {
    if (TEXTBLOCKS.has(node.type)) {
      const lines = ['']
      const struck = [true]
      for (const child of node.content ?? []) {
        if (child.type === 'hardBreak') {
          lines.push('')
          struck.push(true)
        } else if (child.text) {
          lines[lines.length - 1] += child.text
          if (child.text.trim() && !child.marks?.some(m => m.type === 'strike')) struck[struck.length - 1] = false
        }
      }
      lines.forEach((text, i) =>
        out.push({
          line: out.length,
          text: text.trim(),
          out: waiting || (struck[i] && !!text.trim()),
          heading: node.type === 'heading',
        }),
      )
      return
    }
    const unticked = node.type === 'taskItem' ? node.attrs?.checked !== true : waiting
    for (const child of node.content ?? []) walk(child, unticked)
  }
  if (doc) walk(doc, false)
  return out
}

/** Titles of a list of spending, and of a list of anything but. */
const SPENT =
  /\b(expenses?|gastos|nagastos|ginastos|spent|spending|spend|resibo|receipts?|bayad|binayaran|bought|pinamili)\b/
const NOT_YET =
  /\b(budget|plans?|planning|wish ?list|to buy|bibilhin|bilhin|shopping list|grocery list|quote|quotation|quotes|canvass?|prices?|price list|estimate|goals?|ipon|savings|utang|debts?|loan|payables?|receivables?|reminders?|to do|todo|passwords?|menu|recipe)\b/

/** Sums and leftovers, which are about the lines and not one of them; and money somebody owes. */
const ABOUT =
  /\b(sub ?total|total|totals|kabuuan|balance|remaining|left|natira|natitira|tira|sukli|change|budget|target|limit|sum|average|per day|a day|each day|owes?|utang|hiram|lent|borrowed|estimate|est)\b/
/** Times, phone numbers, links and addresses. */
const NOT_MONEY = /https?:|www\.|@\w+\.|\b(?:\+?63|0)9\d{2}[\s-]?\d{3}[\s-]?\d{4}\b|\b\d{1,2}:\d{2}\b/

type Sure = 'sure' | 'maybe' | 'bare' | null

function howSure(entries: ToLog[], text: string, ctx: ParseCtx): Sure {
  const said = norm(text)
  if (!said || ABOUT.test(said) || NOT_MONEY.test(text) || !/\p{L}/u.test(text)) return null
  const first = entries[0]
  if (!first) return null
  if (first.type === 'transfer') return first.amount ? 'sure' : null
  const spot = bestAmount(amountSpots(text))
  if (!spot) {
    // A label over other lines - "Food:", "Transpo", "Day 1" - is not a spend with its amount missing.
    if (/:\s*$/.test(text) || said.split(' ').length > 4 || /\d/.test(said)) return null
    if ((ctx.categories ?? []).some(c => norm(c.name ?? '') === said)) return null
    return first.category || (first.account && first.what) ? 'bare' : null
  }
  if (first.type === 'inflow') return first.account || spot.weight >= 4 ? 'sure' : null
  // A sentence with a number in it is a sentence.
  if (said.split(' ').filter(w => /\p{L}/u.test(w)).length > 12) return null
  if (entries.some(e => e.category || e.account || e.unknownAccount) || spot.weight >= 3) return 'sure'
  return spot.weight >= 0 ? 'maybe' : null
}

export interface NoteSpending {
  entries: ToLog[]
  /** The words of each line offered, by its number: what smart reading is sent when a line is not clear. */
  lines: Map<number, string>
  /** The days its title gives, YYYY-MM-DD: none, one, or a run of them. */
  days: string[]
}

const NOTHING: NoteSpending = { entries: [], lines: new Map(), days: [] }

/** Whether the whole note is about money that is not spent: a budget, a list to buy. */
const isNotYet = (title: string) => NOT_YET.test(title) && !SPENT.test(title)

export function noteSpending(doc: NoteDoc | null | undefined, ctx: ParseCtx): NoteSpending {
  const all = noteTexts(doc)
  if (!all.some(l => /\d/.test(l.text))) return NOTHING
  const at = all.findIndex(l => l.text)
  const title = norm(all[at].text)
  if (isNotYet(title)) return NOTHING

  const read = all
    .filter((l, i) => l.text && !l.out && (i !== at || !l.heading || isOneLine(all, at)))
    .map(l => {
      const entries = readText(l.text, l.line, ctx)
      return { ...l, entries, sure: howSure(entries, l.text, ctx) }
    })
  const sure = read.filter(l => l.sure === 'sure').length
  const withWords = read.filter(l => /\p{L}/u.test(l.text) && !l.heading).length
  // "Groceries", with what was bought ticked off.
  const named = (ctx.categories ?? []).some(c => c.type !== 'inflow' && norm(c.name ?? '') === title)
  const isList = named || SPENT.test(title) || (sure >= 2 && sure * 2 >= withWords)

  const taken = read.filter(l => l.sure === 'sure' || (isList && l.sure))
  // Only words, and not one amount: a list of places, not of spending.
  if (!taken.some(l => l.sure !== 'bare')) return NOTHING
  return {
    entries: taken.flatMap(l => l.entries),
    lines: new Map(taken.map(l => [l.line, l.text])),
    days: readDays(all[at].text, ctx.today ?? new Date())?.days ?? [],
  }
}

/** A note that is one line and nothing else: its title is all there is to read. */
const isOneLine = (all: NoteText[], at: number) => all.every((l, i) => i === at || !l.text)
