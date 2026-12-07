import { useSyncExternalStore } from 'react'

/**
 * Which part of the notes the list is showing: the folders themselves
 * (`screen: 'folders'`), or notes - all of them or one folder
 * (`folder`: 'all' or a folder's syncId), a tag narrowing either. `screen`
 * is null until the person has gone one way or the other, and then the way
 * the list was set up to open decides (notesPrefs.ts, screenOf).
 *
 * Kept for the session, outside the page, because more than the list wants
 * to know: the computer's New note button sits in the page's header, not in
 * the list, and a note started while a folder is open begins in it. The same
 * shape as the Insights period (features/insights/lib/period.ts): sessionStorage, so
 * a reload keeps it and a new visit starts from the beginning.
 */
export interface NotesView {
  folder: string
  tag: string | null
  screen: 'folders' | 'notes' | null
}

const KEY = 'spendr-notes-view'

function read(): NotesView {
  try {
    const v = JSON.parse(sessionStorage.getItem(KEY) ?? 'null')
    return {
      folder: typeof v?.folder === 'string' && v.folder ? v.folder : 'all',
      tag: typeof v?.tag === 'string' && v.tag ? v.tag : null,
      screen: v?.screen === 'folders' || v?.screen === 'notes' ? v.screen : null,
    }
  } catch {
    return { folder: 'all', tag: null, screen: null }
  }
}

let view = read()
const listeners = new Set<() => void>()

const subscribe = (fn: () => void) => {
  listeners.add(fn)
  return () => {
    listeners.delete(fn)
  }
}

export const getNotesView = () => view

export function setNotesView(patch: Partial<NotesView>) {
  const next = { ...view, ...patch }
  if (next.folder === view.folder && next.tag === view.tag && next.screen === view.screen) return
  view = next
  try {
    sessionStorage.setItem(KEY, JSON.stringify(view))
  } catch {
    /* storage off: it lasts as long as the page */
  }
  for (const fn of listeners) fn()
}

/** The view, and a way to change it; every user of it moves together. */
export function useNotesView() {
  return [useSyncExternalStore(subscribe, getNotesView, getNotesView), setNotesView] as const
}

/**
 * The screen the list is on: always notes when it is set up to open on them,
 * and otherwise the folders until one is opened.
 */
export const screenOf = (v: NotesView, prefs: { start: 'notes' | 'folders' }): 'folders' | 'notes' =>
  prefs.start === 'folders' ? (v.screen ?? 'folders') : 'notes'

/**
 * What a new note starts with in this view: the open folder, and the tag
 * being looked at - nothing, on the screen of folders, where none is open.
 */
export const filingOf = (
  v: { folder: string; tag: string | null },
  screen: 'folders' | 'notes' = 'notes',
): { folder: string | null; tags: string[] } =>
  screen === 'folders'
    ? { folder: null, tags: [] }
    : { folder: v.folder === 'all' ? null : v.folder, tags: v.tag ? [v.tag] : [] }
