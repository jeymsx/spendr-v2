import { EditorContent, useEditor } from '@tiptap/react'
import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { useLocation, useNavigate, useParams } from 'react-router-dom'

import db from '@/db/db'
import { useFolders } from '@/features/notes/hooks/useFolders'
import { NOTE_EXTENSIONS } from '@/features/notes/lib/extensions'
import { keepCaretClear } from '@/features/notes/lib/keyboardRoom'
import { discardIfBlank, restoreNote, saveNote, setPinned, trashNote, daysLeft } from '@/features/notes/lib/notes'
import { noteStamp } from '@/features/notes/lib/noteText'
import { docOf, takeDoc } from '@/features/notes/lib/openDoc'
import PageHeader from '@/shared/components/PageHeader'
import { useBack } from '@/shared/hooks/useBack'
import { useRow, useTable } from '@/shared/hooks/useTable'
import { rememberKeyboard } from '@/shared/lib/keyboard'
import { releaseKeyboard } from '@/shared/lib/keyboardHold'
import { plural } from '@/shared/lib/plural'
import { useToast } from '@/shared/providers/ToastContext'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import EmptyState from '@/shared/ui/EmptyState'
import IconButton from '@/shared/ui/IconButton'
import Menu, { anchorOf, MenuItem, MenuSep } from '@/shared/ui/Menu'

import { FilingPills } from './filing/FilingPills'
import { MoveToFolderSheet } from './filing/MoveToFolderSheet'
import { TagsSheet } from './filing/TagsSheet'
import FormatControls, { formatCommands, useFormatState } from './FormatControls'
import { IconBin, IconChecklist, IconFolder, IconMore, IconNoLog, IconPin, IconShare, IconTag } from './Icons'

import type { MenuAnchor } from '@/shared/ui/Menu'
import type { NoteDoc, NoteRow } from '@/types'
import type { Editor, JSONContent } from '@tiptap/react'

/**
 * One note, open: the words on the page and nothing else, as iOS Notes has
 * it. No Save - it writes itself a moment after each change (features/notes/lib/notes.ts) -
 * and no title field: the first line is the title.
 *
 * ── On a phone ──
 *
 * While you write, the header holds Aa, a checklist and Done. Aa swaps the
 * keyboard for the formatting panel, as on an iPhone; Aa again, the panel's
 * X, or a tap on the note swaps it back.
 *
 * They were a bar on the keyboard, and nothing of ours can sit there on an
 * iPhone. iOS puts its own ^ v ✓ bar on the keyboard, which a web page
 * cannot remove, and the installed app reports the screen short by the
 * status bar, so a bar placed from the screen's height landed behind iOS's.
 * The header is also the part of the page iOS can be kept from moving while
 * you type (keyboardRoom.ts).
 *
 * ── On a computer ──
 *
 * The same controls sit in one bar above the note, and the editor never
 * loses its focus to them.
 *
 * ── Filed ──
 *
 * The note's menu has Move to folder and Tags, each a sheet (NoteFiling.tsx);
 * where it is filed shows under its date, each opening the same sheet.
 *
 * ── Left blank, not kept ──
 *
 * A note opened and left without a word goes (discardIfBlank). Checked when
 * the editor unmounts, a turn later, so that React's development mode -
 * which unmounts and mounts every component once - does not throw away a
 * note that is still open.
 *
 * ── Written from somewhere else ──
 *
 * A sync can bring a newer copy of the open note from another device. If
 * nothing has been typed here since the last save, the editor takes it; if
 * something has, what is here wins when it saves, the way every synced table
 * settles a conflict (the newer write).
 */

/* Its own piece: it brings the parser and the list with it, and the note
   should open without waiting for either. */
const NoteToLog = lazy(() => import('./NoteToLog'))

/** How long typing pauses before the note is written, in ms. */
const SAVE_AFTER = 400

/** How long after a touch the focus it brings still counts as that touch's, in ms. */
const TAP_FRESH = 1000

/** Editors open on each note, for the blank-note check. */
const openEditors = new Map<number, number>()

const onDesktop = () => typeof document !== 'undefined' && document.documentElement.classList.contains('web')

export default function NoteEditor() {
  const { id } = useParams()
  const noteId = Number(id)
  const back = useBack('/notes')
  const location = useLocation()
  const fresh = !!(location.state as { fresh?: boolean } | null)?.fresh
  // null: looked, and it is not there. undefined: still looking.
  const note = useRow('notes', noteId)

  if (note === undefined) {
    return (
      <div className="pb-page">
        <PageHeader title="" backLabel="Back to notes" onBack={back} />
      </div>
    )
  }
  if (note === null) {
    return (
      <div className="pb-page">
        <PageHeader title="" backLabel="Back to notes" onBack={back} />
        <div className="px-5">
          <EmptyState
            art="notFound"
            title="Note not found"
            body="It may have been deleted for good."
            action={
              <Button variant="tint" size="sm" className="px-4" onClick={back}>
                Back to notes
              </Button>
            }
          />
        </div>
      </div>
    )
  }
  return <NoteBody key={noteId} note={note} back={back} fresh={fresh} />
}

interface NoteBodyProps {
  note: NoteRow
  back: () => void
  /** just made from the pencil, so the caret goes in at once */
  fresh: boolean
}

function NoteBody({ note, back, fresh }: NoteBodyProps) {
  const noteId = note.id as number
  const navigate = useNavigate()
  const { showToast } = useToast()
  const [desktop] = useState(onDesktop)
  const readOnly = !!note.deletedAt

  const [focused, setFocused] = useState(false)
  const [formatOpen, setFormatOpen] = useState(false)
  const [menuAt, setMenuAt] = useState<MenuAnchor | null>(null)
  /** The sheet open over the note for filing it: its folder, or its tags. */
  const [filing, setFiling] = useState<'folder' | 'tags' | null>(null)
  /** Stops offering to log this note's lines, while there are some (NoteToLog). */
  const [stopOffer, setStopOffer] = useState<(() => void) | null>(null)
  const onOffer = useCallback((stop: (() => void) | null) => setStopOffer(() => stop), [])
  const folders = useFolders()
  const allNotes = useTable('notes', [])
  const folderName = note.folder ? ((folders ?? []).find(f => f.syncId === note.folder)?.name ?? null) : null

  /* Where the last touch on the note landed. The caret is going there, but
     the focus arrives before the selection has moved (keyboardRoom.ts). */
  const tap = useRef<{ x: number; y: number; at: number } | null>(null)

  /* What the last save wrote, the document as it stands, whether anything
     is waiting to be written, and the write in flight. */
  const written = useRef(note.updatedAt)
  const latest = useRef<NoteDoc>(note.doc)
  const dirty = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  const inFlight = useRef<Promise<void>>(Promise.resolve())

  /* Said once when a save fails, not after every keystroke's retry, and
     again only after one has worked. A note that cannot be written - the
     device out of space, the commonest reason - used to fail without a word,
     and the text was gone once the note was left. */
  const toastRef = useRef(showToast)
  useEffect(() => {
    toastRef.current = showToast
  })
  const warned = useRef(false)

  const save = useCallback(async () => {
    if (!dirty.current) return
    dirty.current = false
    try {
      written.current = await saveNote(noteId, latest.current)
      warned.current = false
    } catch (e) {
      dirty.current = true
      console.error('[NoteEditor] save failed:', e)
      if (!warned.current) {
        warned.current = true
        toastRef.current('Note not saved. Your device may be out of space.', 'error')
      }
    }
  }, [noteId])

  const flush = useCallback(() => {
    if (timer.current) {
      clearTimeout(timer.current)
      timer.current = null
    }
    inFlight.current = inFlight.current.then(save)
    return inFlight.current
  }, [save])
  const flushRef = useRef(flush)
  useEffect(() => {
    flushRef.current = flush
  }, [flush])

  const editor = useEditor({
    extensions: NOTE_EXTENSIONS,
    // A stored document is read-only (types/rows.ts NoteDoc); Tiptap only reads it.
    content: note.doc as JSONContent,
    editable: !readOnly,
    editorProps: {
      attributes: {
        class: 'note-doc',
        'aria-label': 'Note',
        autocapitalize: 'sentences',
        spellcheck: 'true',
        // Its own caret, kept clear here (keyboardRoom.ts), not by the pages' guard.
        'data-own-keyboard': '',
      },
      /* Keeping the caret in view. On a phone, clear of the header and the
         keyboard, by scrolling the note alone: ProseMirror's own way ends by
         scrolling the window, and on an iPhone that slides the whole page
         (keyboardRoom.ts). On a computer, ProseMirror's way, clear of the bar
         above the note. */
      handleScrollToSelection: view => !desktop && keepCaretClear(view),
      scrollMargin: { top: 90, bottom: 80, left: 0, right: 0 },
      scrollThreshold: { top: 90, bottom: 80, left: 0, right: 0 },
    },
    onUpdate: ({ editor: e, transaction }) => {
      /* Only a change to the document is something to save. Tiptap also
         emits an update with no change in it - setEditable does, below, as
         the note opens - and saving that stamped editedAt on every note
         merely opened, so opening one moved it to the top of the list. */
      if (transaction && !transaction.docChanged) return
      latest.current = docOf(e)
      dirty.current = true
      if (timer.current) clearTimeout(timer.current)
      timer.current = setTimeout(() => {
        flushRef.current()
      }, SAVE_AFTER)
    },
    onFocus: ({ editor: e }) => {
      setFocused(true)
      setFormatOpen(false)
      if (desktop) return
      /* The caret above where the keyboard is about to be, before it is up,
         so iOS finds nothing to scroll the page for (keyboardRoom.ts). */
      const touched = tap.current && performance.now() - tap.current.at < TAP_FRESH ? tap.current : null
      tap.current = null
      keepCaretClear(e.view, touched)
    },
    onBlur: () => {
      setFocused(false)
      flushRef.current()
    },
  })

  // Just made: write in it straight away. The pencil held the keyboard up (shared/lib/keyboardHold.ts).
  useEffect(() => {
    if (!editor || readOnly) {
      releaseKeyboard()
      return
    }
    if (fresh) editor.commands.focus('end')
    releaseKeyboard()
  }, [editor]) // eslint-disable-line react-hooks/exhaustive-deps

  // Put in Recently deleted, or put back, while open.
  // false: no update event, which would read as an edit (see onUpdate).
  useEffect(() => {
    editor?.setEditable(!readOnly, false)
  }, [editor, readOnly])

  // A newer copy, from another device or from logging its lines (openDoc.ts).
  useEffect(() => {
    if (!editor || editor.isDestroyed) return
    if (note.updatedAt === written.current) return
    takeDoc(editor, note.doc, { words: !dirty.current })
    latest.current = docOf(editor)
    if (!dirty.current) written.current = note.updatedAt
  }, [editor, note.updatedAt, note.doc])

  // Leaving the app mid-sentence: write it now, not in 400ms that may never come.
  useEffect(() => {
    const now = () => {
      flushRef.current()
    }
    const onHide = () => {
      if (document.visibilityState === 'hidden') now()
    }
    document.addEventListener('visibilitychange', onHide)
    window.addEventListener('pagehide', now)
    return () => {
      document.removeEventListener('visibilitychange', onHide)
      window.removeEventListener('pagehide', now)
    }
  }, [])

  // Written down on the way out, and thrown away if there was nothing to write.
  useEffect(() => {
    openEditors.set(noteId, (openEditors.get(noteId) ?? 0) + 1)
    return () => {
      openEditors.set(noteId, Math.max(0, (openEditors.get(noteId) ?? 1) - 1))
      const saved = flushRef.current()
      setTimeout(() => {
        saved.finally(() => {
          if (!openEditors.get(noteId))
            discardIfBlank(noteId).catch(e => console.error('[NoteEditor] discard failed:', e))
        })
      }, 0)
    }
  }, [noteId])

  const removing = useRef(false)
  async function remove() {
    // Once: a second tap went back twice, off the notes altogether.
    if (removing.current) return
    removing.current = true
    await flush()
    await trashNote(noteId)
    back()
    showToast('Moved to Recently deleted', 'success', {
      actionLabel: 'Undo',
      onAction: () => {
        restoreNote(noteId)
          .then(() => navigate(`/notes/${noteId}`))
          .catch(e => console.error('[NoteEditor] undo failed:', e))
      },
    })
  }

  async function togglePin() {
    await setPinned(noteId, !note.pinned)
    showToast(note.pinned ? 'Unpinned' : 'Pinned')
  }

  const canShare = typeof navigator !== 'undefined' && typeof navigator.share === 'function'
  async function share() {
    await flush()
    const saved = await db.notes.get(noteId)
    try {
      await navigator.share({ title: saved?.title || 'Note', text: saved?.text ?? '' })
    } catch {
      /* closed without sharing */
    }
  }

  /* Aa: the keyboard down, the panel up. The note keeps its selection, and
     the panel's buttons work on it. */
  function openFormat() {
    setFormatOpen(true)
    editor?.commands.blur()
  }
  /* Back to writing: focused inside the tap, so iOS brings the keyboard back. */
  function closeFormat() {
    editor?.commands.focus()
    setFormatOpen(false)
  }

  /* Done: the keyboard or the panel down, whichever is up. */
  function done() {
    setFormatOpen(false)
    editor?.commands.blur()
  }

  const writing = (focused || formatOpen) && !readOnly && !desktop

  /* While you write: the note taller than the room above the keyboard, and a
     drag past its end kept in it rather than moving the page (index.css,
     html.note-writing). */
  useEffect(() => {
    if (!writing) return
    const root = document.documentElement
    root.classList.add('note-writing')
    return () => root.classList.remove('note-writing')
  }, [writing])

  /* The keyboard, as it comes and goes. Its height is kept for the next time
     it opens. If iOS scrolled the page anyway, the page goes back and the note
     scrolls instead - not more than once a beat, so a scroll iOS insists on
     is never fought over. */
  useEffect(() => {
    if (desktop || !editor) return
    const vv = window.visualViewport
    if (!vv) return
    let undone = -Infinity
    const onChange = () => {
      rememberKeyboard('text')
      if (editor.isDestroyed || !editor.isFocused) return
      if (Math.abs(vv.scale - 1) > 0.01) return
      if (vv.offsetTop > 1 && performance.now() - undone > 300) {
        undone = performance.now()
        window.scrollTo(0, 0)
      }
      keepCaretClear(editor.view)
    }
    vv.addEventListener('resize', onChange)
    vv.addEventListener('scroll', onChange)
    return () => {
      vv.removeEventListener('resize', onChange)
      vv.removeEventListener('scroll', onChange)
    }
  }, [editor, desktop])

  return (
    <div className="pb-page">
      <PageHeader
        title={<span className="sr-only">{note.title || 'New note'}</span>}
        backLabel="Back to notes"
        onBack={back}
        action={
          writing && editor ? (
            <WritingActions
              editor={editor}
              focused={focused}
              formatOpen={formatOpen}
              onFormat={formatOpen ? closeFormat : openFormat}
              onDone={done}
            />
          ) : (
            <IconButton
              label="Note options"
              aria-haspopup="menu"
              aria-expanded={!!menuAt}
              onClick={e => setMenuAt(anchorOf(e.currentTarget))}
            >
              <IconMore size={19} />
            </IconButton>
          )
        }
      />

      {readOnly && (
        <div className="px-5 mb-4">
          <Card padding="md" className="flex items-center gap-3">
            <p className="flex-1 text-13 text-slate-600 dark:text-slate-300">
              In Recently deleted. It goes for good in {plural(daysLeft(note.deletedAt as string), 'day')}.
            </p>
            <Button size="sm" className="px-4 shrink-0" onClick={() => restoreNote(noteId)}>
              Put back
            </Button>
          </Card>
        </div>
      )}

      {desktop && editor && !readOnly && (
        <div className="note-desk-bar sticky top-0 z-10 mx-5 mb-3">
          <FormatControls editor={editor} layout="bar" />
        </div>
      )}

      <p className="px-5 mb-3 text-center text-12 text-slate-400 dark:text-slate-500 tabular-nums">
        {noteStamp(note.editedAt)}
      </p>

      <FilingPills
        folderName={folderName}
        tags={note.tags ?? []}
        onFolder={() => setFiling('folder')}
        onTags={() => setFiling('tags')}
      />

      <div
        className="px-5"
        onPointerDownCapture={e => {
          if (e.pointerType !== 'mouse') tap.current = { x: e.clientX, y: e.clientY, at: performance.now() }
        }}
        onClick={e => {
          // A tap under the last line: the caret at the end, as on an iPhone.
          if (!editor || readOnly || e.target !== e.currentTarget) return
          editor.commands.focus('end')
        }}
      >
        <EditorContent editor={editor} />
      </div>

      {!readOnly && (
        <Suspense fallback={null}>
          <NoteToLog note={note} hidden={writing} flush={flush} onOffer={onOffer} />
        </Suspense>
      )}

      {formatOpen && editor && !desktop && <FormatPanel editor={editor} onClose={closeFormat} />}

      <Menu at={menuAt} onClose={() => setMenuAt(null)} label="Note options">
        <MenuItem icon={<IconPin size={18} />} onSelect={togglePin}>
          {note.pinned ? 'Unpin note' : 'Pin note'}
        </MenuItem>
        <MenuItem icon={<IconFolder size={18} />} onSelect={() => setFiling('folder')}>
          Move to folder
        </MenuItem>
        <MenuItem icon={<IconTag size={18} />} onSelect={() => setFiling('tags')}>
          Tags
        </MenuItem>
        {stopOffer && (
          <MenuItem icon={<IconNoLog size={18} />} onSelect={stopOffer}>
            Don’t offer to log
          </MenuItem>
        )}
        {canShare && (
          <MenuItem icon={<IconShare size={18} />} onSelect={share}>
            Share
          </MenuItem>
        )}
        <MenuSep />
        <MenuItem icon={<IconBin size={18} />} danger onSelect={remove}>
          Delete note
        </MenuItem>
      </Menu>

      <MoveToFolderSheet
        open={filing === 'folder'}
        onClose={() => setFiling(null)}
        note={note}
        folders={folders ?? []}
      />
      <TagsSheet open={filing === 'tags'} onClose={() => setFiling(null)} note={note} all={allNotes!} />
    </div>
  )
}

/**
 * Refuses the mouse-down, which is what moves the focus - so a tap on a
 * header button leaves the caret and the keyboard where they are, as the
 * note's other buttons do (FormatControls.tsx NoteButton).
 */
const keepFocus = (e: React.MouseEvent) => e.preventDefault()

interface WritingActionsProps {
  editor: Editor
  /** the keyboard is up, and the checklist keeps the caret in the note. With
   *  the panel up instead, it works on the selection and leaves the keyboard
   *  down. */
  focused: boolean
  formatOpen: boolean
  onFormat: () => void
  onDone: () => void
}

/**
 * The header while a note is written on a phone: Aa, a checklist, Done.
 */
function WritingActions({ editor, focused, formatOpen, onFormat, onDone }: WritingActionsProps) {
  const st = useFormatState(editor)
  const cmd = formatCommands(editor, st, focused)
  return (
    <>
      <IconButton
        label="Format"
        aria-pressed={formatOpen}
        variant={formatOpen ? 'primary' : 'surface'}
        onMouseDown={keepFocus}
        onClick={onFormat}
      >
        <span aria-hidden="true" className="text-15 font-semibold leading-none">
          Aa
        </span>
      </IconButton>
      <IconButton
        label="Checklist"
        aria-pressed={!!st?.task}
        variant={st?.task ? 'primary' : 'surface'}
        onMouseDown={keepFocus}
        onClick={cmd.task}
      >
        <IconChecklist size={18} />
      </IconButton>
      <Button variant="tint" size="xs" className="px-4" onClick={onDone}>
        Done
      </Button>
    </>
  )
}

interface FormatPanelProps {
  editor: Editor
  onClose: () => void
}

function FormatPanel({ editor, onClose }: FormatPanelProps) {
  return (
    <div className="note-format bg-panel" role="dialog" aria-label="Format">
      <div className="flex items-center justify-between mb-3">
        <p className="text-15 font-semibold text-slate-800 dark:text-white">Format</p>
        <IconButton label="Close format" size="sm" variant="tint" onClick={onClose}>
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.4"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M6 6l12 12M18 6 6 18" />
          </svg>
        </IconButton>
      </div>
      <FormatControls editor={editor} layout="panel" />
    </div>
  )
}
