import { loggedIn } from './noteLogged'

import type { NoteDoc } from '@/types'
import type { Editor, JSONContent } from '@tiptap/react'

/**
 * The open note's document: out of the editor as it is stored, and a newer
 * stored copy into the editor.
 *
 * The two are not the same shape. The editor always carries `attrs` on the
 * document, with a null in it for a note nothing was logged from, and
 * setContent leaves those attributes as they were - it replaces what is in
 * the document, not the document. So both are done here, once.
 */

/** As it is stored: with the lines logged from it, when there are any. */
export function docOf(editor: Editor): NoteDoc {
  // Its top node always has a type, 'doc'.
  const { attrs: _attrs, ...doc } = editor.getJSON() as NoteDoc
  const logged = loggedIn(editor.getJSON() as NoteDoc)
  return logged.length ? { ...doc, attrs: { logged } } : doc
}

const same = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b)

/**
 * A copy of this note written somewhere else: another device, or the list
 * that just logged some of it. Neither is an edit, so neither is saved again
 * or undone by the note's own Undo.
 *
 * @param words  false when there is something typed here that is not saved
 *   yet: only what was logged is taken, and these words win when they save
 */
export function takeDoc(editor: Editor, doc: NoteDoc, { words }: { words: boolean }) {
  if (words && !same(editor.getJSON().content, doc.content)) {
    editor.commands.setContent(doc as JSONContent, { emitUpdate: false })
  }
  const logged = loggedIn(doc)
  if (same(loggedIn(editor.getJSON() as NoteDoc), logged)) return
  editor.view.dispatch(
    editor.state.tr
      .setDocAttribute('logged', logged.length ? logged : null)
      .setMeta('addToHistory', false)
      .setMeta('preventUpdate', true),
  )
}
