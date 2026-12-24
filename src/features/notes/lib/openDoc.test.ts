// @vitest-environment jsdom
import { Editor } from '@tiptap/react'
import { afterEach, describe, expect, it } from 'vitest'

import { NOTE_EXTENSIONS } from './extensions'
import { loggedIn } from './noteLogged'
import { docOf, takeDoc } from './openDoc'

import type { NoteDoc } from '@/types'
import type { JSONContent } from '@tiptap/react'

/** The real editor, with the real extensions: what is tested is what they do with an attribute of ours. */
const doc = (words: string, logged?: string[]): NoteDoc => ({
  type: 'doc',
  ...(logged ? { attrs: { logged } } : {}),
  content: [{ type: 'paragraph', content: [{ type: 'text', text: words }] }],
})
let editor: Editor
const open = (d: NoteDoc) => {
  editor = new Editor({ extensions: NOTE_EXTENSIONS, content: d as JSONContent })
  return editor
}
afterEach(() => editor.destroy())

describe('what was logged from a note', () => {
  it('goes in and out of the editor, and is not there when nothing was', () => {
    expect(docOf(open(doc('jeep 13', ['jeep 13'])))).toEqual(doc('jeep 13', ['jeep 13']))
    editor.destroy()
    expect(docOf(open(doc('jeep 13')))).toEqual(doc('jeep 13'))
  })

  it('stays while the words are edited', () => {
    open(doc('jeep 13', ['jeep 13'])).commands.insertContentAt(editor.state.doc.content.size, 'x')
    expect(loggedIn(docOf(editor))).toEqual(['jeep 13'])
  })

  it('is never part of the page, or of what is copied from it', () => {
    expect(open(doc('jeep 13', ['taho 20'])).getHTML()).toBe('<p>jeep 13</p>')
    expect(editor.getText()).toBe('jeep 13')
  })
})

describe('a copy written somewhere else', () => {
  it('is taken words and all, without counting as an edit', () => {
    let edits = 0
    open(doc('jeep 13')).on('update', () => edits++)
    takeDoc(editor, doc('jeep 13 cash', ['jeep 13 cash']), { words: true })
    expect(docOf(editor)).toEqual(doc('jeep 13 cash', ['jeep 13 cash']))
    takeDoc(editor, doc('jeep 13 cash'), { words: true })
    expect(docOf(editor)).toEqual(doc('jeep 13 cash'))
    expect(edits).toBe(0)
  })

  it('leaves what is being typed alone', () => {
    takeDoc(open(doc('jeep 13 and more')), doc('jeep 13', ['jeep 13']), { words: false })
    expect(docOf(editor)).toEqual(doc('jeep 13 and more', ['jeep 13']))
  })

  it('is not something Undo takes back', () => {
    open(doc('jeep 13')).commands.insertContentAt(1, 'to ')
    takeDoc(editor, { ...docOf(editor), attrs: { logged: ['to jeep 13'] } }, { words: true })
    editor.commands.undo()
    expect(docOf(editor)).toEqual(doc('jeep 13', ['to jeep 13']))
  })
})
