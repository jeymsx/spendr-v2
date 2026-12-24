import db, { UNSYNCED } from '@/db/db'
import { amountSpots } from '@/features/logging/lib/quickParse/amounts'
import { withinEdits } from '@/features/logging/lib/quickParse/match'
import { norm } from '@/features/logging/lib/quickParse/text'

import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { NoteDoc } from '@/types'

/**
 * Which of a note's lines have been logged.
 *
 * ── Kept beside the words, never in them ──
 *
 * The note keeps a list of what was logged from it, on the document itself
 * (`doc.attrs.logged`, extensions.ts NoteDocument). It is not drawn, copied or
 * shared, no word of the note changes, and it goes wherever the note goes: to
 * your other devices and into a backup, with no table or column of its own.
 *
 * ── By what was said ──
 *
 * What is kept is the words that were logged, "jeep to work 26 cash", not
 * where they stood, so lines can be added, moved and deleted around them. A
 * word put right does not bring a line back; another amount does, since that
 * is money nobody has logged.
 *
 * A copy of the app from before this drops the list when it saves the note.
 * The lines are offered again then, and the ones in the ledger say so
 * (features/logging/lib/toLog/already.ts).
 */

const isList = (v: unknown): v is string[] => Array.isArray(v) && v.every(s => typeof s === 'string')

export const loggedIn = (doc: NoteDoc | null | undefined): string[] =>
  isList(doc?.attrs?.logged) ? doc.attrs.logged : []

/** Longest list a note keeps: a year of a daily list. */
const MOST = 1000

const amountsOf = (said: string) =>
  amountSpots(said)
    .map(s => s.amount)
    .sort((a, b) => a - b)
    .join('|')
const wordsOf = (said: string) =>
  norm(said)
    .split(' ')
    .filter(w => w && !/^[\d.,]+$/.test(w))

/** The same line, put another way: its amount unchanged, or written in since, and most of its words. */
function sameLine(kept: string, said: string): boolean {
  const was = amountsOf(kept)
  if (was && was !== amountsOf(said)) return false
  const a = wordsOf(kept)
  const b = wordsOf(said)
  if (!a.length || !b.length) return !a.length && !b.length
  const shared = a.filter(w => b.some(x => withinEdits(x, w, w.length > 3 ? 1 : 0))).length
  return shared * 2 >= Math.max(a.length, b.length)
}

/** The entries not logged yet. Each line kept answers for one: two jeeps logged once leaves one. */
export function notLogged(entries: ToLog[], logged: string[]): ToLog[] {
  if (!logged.length) return entries
  const left = [...logged]
  const take = (find: (kept: string) => boolean) => {
    const i = left.findIndex(find)
    if (i < 0) return false
    left.splice(i, 1)
    return true
  }
  // Word for word first, so that a near match never uses up another line's own.
  const near = entries.filter(e => !take(kept => kept === norm(e.said)))
  const open = new Set(near.filter(e => !take(kept => sameLine(kept, e.said))))
  return entries.filter(e => open.has(e))
}

async function change(noteId: number, next: (logged: string[]) => string[]) {
  const note = await db.notes.get(noteId)
  if (!note) return
  const kept = next(loggedIn(note.doc)).slice(-MOST)
  const { logged: _was, ...attrs } = note.doc.attrs ?? {}
  const doc: NoteDoc = { ...note.doc, attrs: kept.length ? { ...attrs, logged: kept } : attrs }
  if (!Object.keys(doc.attrs!).length) delete doc.attrs
  // Not `editedAt`: nobody wrote in it, and the list is sorted by that.
  await db.notes.update(noteId, { doc, updatedAt: new Date().toISOString(), synced: UNSYNCED })
}

/** Written on the note, for a copy of it that is open to pick up (NoteEditor). */
export const rememberLogged = (noteId: number, said: string[]) =>
  change(noteId, logged => [...logged, ...said.map(norm)])

export const forgetLogged = (noteId: number, said: string[]) =>
  change(noteId, logged => {
    const left = [...logged]
    for (const s of said.map(norm)) {
      const i = left.lastIndexOf(s)
      if (i >= 0) left.splice(i, 1)
    }
    return left
  })
