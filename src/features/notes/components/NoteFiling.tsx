import { useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import db from '@/db/db'
import { FOLDER_MAX, MAX_TAGS, TAG_MAX, normalizeTag, tagCounts } from '@/features/notes/lib/noteFiling'
import { createFolder, deleteFolder } from '@/features/notes/lib/noteFolders'
import { moveNote, setNoteTags } from '@/features/notes/lib/notes'
import { useNotesPrefs } from '@/features/notes/lib/notesPrefs'
import FadeScroller from '@/shared/components/FadeScroller'
import { IconChevronLeft, IconChevronRight, IconNotes } from '@/shared/components/Icons'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import Field from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import { RAIL_TOUCH } from '@/shared/ui/Rail'
import SectionLabel from '@/shared/ui/SectionLabel'
import Sheet from '@/shared/ui/Sheet'
import Switch from '@/shared/ui/Switch'

import { IconAdd, IconBin, IconClose, IconEdit, IconFolder, IconFolderPlus, IconMore, IconTag, IconTick } from './Icons'

import type { NoteFolderRow, NoteRow } from '@/types'

/**
 * How notes are organised, on the page that lists them and in the note that
 * is open (features/notes/lib/noteFiling.ts says what a folder and a tag are).
 *
 * The list is set up to open one of two ways (notesPrefs.ts, the sliders
 * beside New note). On the notes, newest first, it has a row of folders above
 * it - All notes, then each folder, then a way to make one. On the folders,
 * they are the list: All notes, each folder with its count, and a way to make
 * one, and opening a folder shows the notes inside it, with a way back. Tags
 * are a row of their own in either, and any of them narrows the list. A note
 * is filed from its own menu (Move to folder, Tags), or, with a mouse, by
 * dragging its row onto a folder.
 *
 * The same pieces serve the phone and the computer, as the Notes list does.
 */

/** The folders, by name; undefined until read. */
export function useFolders(): NoteFolderRow[] | undefined {
  return (
    useLiveQuery(async () => (await db.note_folders.toArray()).sort((a, b) => a.name.localeCompare(b.name)), [], undefined)
  )
}

/** The type a dragged note row carries. */
export const NOTE_DRAG = 'text/spendr-note'

/** A dragged note is over a folder that will take it. */
const carriesNote = (e: React.DragEvent) => [...(e.dataTransfer?.types ?? [])].includes(NOTE_DRAG)

/**
 * What a folder - a chip, a row - needs to take a dragged note: it lights
 * while one is over it, and filing happens on the drop.
 */
function useDropTargets(onDropNote: (noteId: number, folder: string | null) => void) {
  const [over, setOver] = useState<string | null>(null)
  /** key: 'all' or a folder's syncId. folder: where a drop files the note. */
  return (key: string, folder: string | null) => ({
    onDragOver: (e: React.DragEvent) => { if (carriesNote(e)) { e.preventDefault(); setOver(key) } },
    onDragLeave: () => setOver(o => (o === key ? null : o)),
    onDrop: (e: React.DragEvent) => {
      if (!carriesNote(e)) return
      e.preventDefault()
      setOver(null)
      const id = Number(e.dataTransfer.getData(NOTE_DRAG))
      if (Number.isFinite(id)) onDropNote(id, folder)
    },
    'data-drop': over === key ? 'true' : undefined,
  })
}

/**
 * A mouse's wheel, over a rail, moves it sideways - a computer has no swipe,
 * and a row that only scrolls to a shift-wheel is a row nobody finds the end
 * of. Only until the rail is at its end: then the page takes the wheel again.
 */
function useWheelAcross(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const el = ref.current
    if (!el || !document.documentElement.classList.contains('web')) return
    const onWheel = (e: WheelEvent) => {
      if (Math.abs(e.deltaX) >= Math.abs(e.deltaY)) return
      const max = el.scrollWidth - el.clientWidth
      if (max <= 1) return
      const next = Math.max(0, Math.min(max, el.scrollLeft + e.deltaY))
      if (next === el.scrollLeft) return
      e.preventDefault()
      el.scrollLeft = next
    }
    el.addEventListener('wheel', onWheel, { passive: false })
    return () => el.removeEventListener('wheel', onWheel)
  }, [ref])
}

interface FeatherRailProps {
  label: string
  gap?: string
  children: React.ReactNode
}

/**
 * A row of chips that scrolls sideways, its edges softened where there is
 * more to scroll to (shared/components/FadeScroller) - not wrapped, so a column of
 * any width keeps one line of them.
 */
function FeatherRail({ label, gap = 'gap-2', children }: FeatherRailProps) {
  const ref = useRef<HTMLDivElement>(null)
  useWheelAcross(ref)
  return (
    <FadeScroller ref={ref} axis="x" fade={32} aria-label={label} className={`flex ${gap} px-5 py-1`} style={RAIL_TOUCH}>
      {children}
      <span className="shrink-0 w-3" aria-hidden="true" />
    </FadeScroller>
  )
}

interface ChipProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  on?: boolean
  tone?: 'folder' | 'tag' | 'ghost'
  children: React.ReactNode
}

/**
 * One chip of a rail.
 */
function Chip({ on = false, tone = 'folder', children, className = '', ...rest }: ChipProps) {
  const size = tone === 'tag' ? 'h-7 px-3 text-12' : 'h-8 px-3.5 text-13'
  const look = on
    ? 'bg-primary text-on-primary'
    : tone === 'ghost'
      ? 'text-primary border border-dashed border-primary/40 active:bg-primary/[0.08]'
      : 'bg-slate-100 text-slate-600 active:bg-slate-200 dark:bg-white/[0.07] dark:text-slate-300 dark:active:bg-white/[0.11]'
  return (
    <button
      type="button"
      aria-pressed={tone === 'ghost' ? undefined : on}
      className={`press press-fade shrink-0 inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors duration-150 ${size} ${look} ${className}`}
      {...rest}
    >
      {children}
    </button>
  )
}

interface CountProps {
  n: number
}

/** The count beside a chip's name. */
const Count = ({ n }: CountProps) => <span className="tabular-nums opacity-60 font-medium">{n}</span>

/** What opens a folder's menu, on a chip or a row (useFolderMenu). */
export type FolderMenuBind = (folder: NoteFolderRow) => ReturnType<ReturnType<typeof useFolderMenu>['bind']>

export interface FolderChipsProps {
  folders: NoteFolderRow[]
  counts: Map<string, number>
  total: number
  active: string
  onOpen: (folder: string) => void
  onNewFolder: () => void
  onDropNote: (noteId: number, folder: string | null) => void
  bind: FolderMenuBind
}

/**
 * The folders as a row of chips above the notes: All notes, each folder, and
 * a way to make one.
 */
export function FolderChips({ folders, counts, total, active, onOpen, onNewFolder, onDropNote, bind }: FolderChipsProps) {
  const target = useDropTargets(onDropNote)
  return (
    <div className="note-filing mb-1">
      <FeatherRail label="Folders">
        <Chip on={active === 'all'} onClick={() => onOpen('all')} {...target('all', null)}>
          All notes <Count n={total} />
        </Chip>
        {folders.map(f => (
          <Chip key={f.syncId} on={active === f.syncId} onClick={() => onOpen(String(f.syncId))} {...target(String(f.syncId), f.syncId ?? null)} {...bind(f)}>
            <IconFolder size={15} /> {f.name} <Count n={counts.get(String(f.syncId)) ?? 0} />
          </Chip>
        ))}
        <Chip tone="ghost" onClick={onNewFolder}>
          <IconFolderPlus size={15} /> {folders.length ? 'New' : 'New folder'}
        </Chip>
      </FeatherRail>
    </div>
  )
}

export interface TagRailProps {
  tags: Array<{ tag: string, count: number }>
  active: string | null
  onPick: (tag: string | null) => void
}

/**
 * The tags in use, as a row of chips that scrolls; one narrows the list.
 */
export function TagRail({ tags, active, onPick }: TagRailProps) {
  if (!tags.length) return null
  return (
    <div className="note-filing mb-1">
      <FeatherRail label="Tags" gap="gap-1.5">
        {tags.map(t => (
          <Chip key={t.tag} tone="tag" on={active === t.tag} onClick={() => onPick(active === t.tag ? null : t.tag)}>
            #{t.tag} <Count n={t.count} />
          </Chip>
        ))}
      </FeatherRail>
    </div>
  )
}

interface NavRowProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  icon: React.ReactNode
  label: string
  count?: number
  accent?: boolean
  onPress: () => void
}

/**
 * One row of a list of folders: its glyph, its name, how many notes, and
 * the way in.
 */
function NavRow({ icon, label, count, accent = false, onPress, className = '', ...rest }: NavRowProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`press press-fade w-full flex items-center gap-3 px-4 py-3.5 text-left text-15 font-medium active:bg-slate-50 dark:active:bg-white/[0.04]
        ${accent ? 'text-primary' : 'text-slate-800 dark:text-slate-100'} ${className}`}
      {...rest}
    >
      <span className={accent ? '' : 'text-primary'}>{icon}</span>
      <span className="flex-1 min-w-0 truncate">{label}</span>
      {count != null && <span className="text-13 font-medium tabular-nums text-slate-400 dark:text-slate-500">{count}</span>}
      {!accent && <span className="text-slate-300 dark:text-slate-600"><IconChevronRight size={16} /></span>}
    </button>
  )
}

export type FolderListProps = Omit<FolderChipsProps, 'active'>

/**
 * The folders as the list, for a Notes that opens on them: All notes, each
 * folder with the notes in it, and a way to make one. Opening one shows its
 * notes; a note dragged onto a row is filed there.
 */
export function FolderList({ folders, counts, total, onOpen, onNewFolder, onDropNote, bind }: FolderListProps) {
  const target = useDropTargets(onDropNote)
  return (
    <section className="note-filing px-5 mb-3" aria-label="Folders">
      <Card clip>
        <NavRow icon={<IconNotes size={20} />} label="All notes" count={total} onPress={() => onOpen('all')} {...target('all', null)} />
        {folders.map(f => (
          <div key={f.syncId}>
            <Divider inset="row" />
            <NavRow icon={<IconFolder size={20} />} label={f.name} count={counts.get(String(f.syncId)) ?? 0}
              onPress={() => onOpen(String(f.syncId))} {...target(String(f.syncId), f.syncId ?? null)} {...bind(f)} />
          </div>
        ))}
        <Divider inset="row" />
        <NavRow accent icon={<IconFolderPlus size={20} />} label="New folder" onPress={onNewFolder} />
      </Card>
    </section>
  )
}

export interface FolderHeaderProps {
  name: string
  count: number
  onBack: () => void
  onMore?: ((el: HTMLElement) => void) | null
}

/**
 * Inside a folder on a Notes that opens on folders: the way back, the
 * folder's name and how many notes it holds, and - for a folder, not All
 * notes - its options button.
 */
export function FolderHeader({ name, count, onBack, onMore = null }: FolderHeaderProps) {
  return (
    <div className="px-5 mb-2">
      <div className="flex items-center gap-3 -ml-1.5">
        <button type="button" onClick={onBack} className="press press-fade inline-flex items-center gap-0.5 h-8 pl-1 pr-2 rounded-full text-14 font-semibold text-primary">
          <IconChevronLeft size={18} /> Folders
        </button>
        <span className="flex-1" />
        {onMore && <FolderOptionsButton onPress={onMore} />}
      </div>
      <h2 className="mt-1 text-22 font-bold tracking-tight text-slate-900 dark:text-white truncate">{name}</h2>
      <p className="text-13 text-slate-500 dark:text-slate-400 tabular-nums">{count} {count === 1 ? 'note' : 'notes'}</p>
    </div>
  )
}

export interface FolderOptionsButtonProps {
  onPress: (el: HTMLElement) => void
}

/** The button beside an open folder that opens its menu. */
export function FolderOptionsButton({ onPress }: FolderOptionsButtonProps) {
  return (
    <IconButton label="Folder options" size="sm" aria-haspopup="menu" onClick={(e: React.MouseEvent<HTMLElement>) => onPress(e.currentTarget)}>
      <IconMore size={17} />
    </IconButton>
  )
}

/** Longest a finger holds before it means a menu, in ms, and how far it may drift while it does, in px. */
const HOLD_MS = 480
const HOLD_SLOP = 10

/** Whether a press is a finger's, whose menu is a sheet and not a pop-up. */
const touchy = (e?: { pointerType?: string } | null) => e?.pointerType === 'touch' || (typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: coarse)').matches)

/**
 * A folder's menu - Rename, Delete - and every way to reach it: a right click,
 * the context-menu key, holding a finger on it (what a phone has instead of a
 * right click), and the options button beside an open folder.
 *
 * `bind(folder)` is what goes on a chip or a row; `openFrom(folder, element)`
 * is for a button; `open` is what <FolderMenu> draws.
 */
export function useFolderMenu() {
  const [open, setOpen] = useState<{ folder: NoteFolderRow, x: number, y: number, sheet: boolean } | null>(null)
  const hold = useRef<{ x: number, y: number, timer: ReturnType<typeof setTimeout> } | null>(null)
  /** A hold that opened the menu: the click that may follow its release is not a tap on the folder. */
  const held = useRef(false)

  const stop = () => { if (hold.current) clearTimeout(hold.current.timer); hold.current = null }

  const bind = (folder: NoteFolderRow) => ({
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault()
      stop()
      // A browser's contextmenu event is a PointerEvent where it has pointers; elsewhere pointerType is just absent.
      setOpen({ folder, x: e.clientX, y: e.clientY, sheet: touchy(e.nativeEvent as PointerEvent) })
    },
    onPointerDown: (e: React.PointerEvent) => {
      if (e.pointerType !== 'touch') return
      stop()
      const at = { x: e.clientX, y: e.clientY }
      hold.current = {
        ...at,
        timer: setTimeout(() => {
          hold.current = null
          held.current = true
          navigator.vibrate?.(8)
          setOpen({ folder, ...at, sheet: true })
        }, HOLD_MS),
      }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const h = hold.current
      if (h && Math.hypot(e.clientX - h.x, e.clientY - h.y) > HOLD_SLOP) stop()
    },
    onPointerUp: () => { stop(); if (held.current) setTimeout(() => { held.current = false }, 450) },
    onPointerCancel: stop,
    onPointerLeave: stop,
    onKeyDown: (e: React.KeyboardEvent<HTMLElement>) => {
      if (e.key !== 'ContextMenu' && !(e.shiftKey && e.key === 'F10')) return
      e.preventDefault()
      const r = e.currentTarget.getBoundingClientRect()
      setOpen({ folder, x: r.left + 12, y: r.bottom, sheet: false })
    },
    onClickCapture: (e: React.MouseEvent) => {
      if (!held.current) return
      held.current = false
      e.preventDefault()
      e.stopPropagation()
    },
    className: 'select-none [-webkit-touch-callout:none]',
  })

  /** el: the button it hangs from. */
  const openFrom = (folder: NoteFolderRow, el: HTMLElement) => {
    const r = el.getBoundingClientRect()
    setOpen({ folder, x: r.right - 200, y: r.bottom + 6, sheet: touchy(null) })
  }

  return { open, bind, openFrom, close: () => setOpen(null) }
}

export interface FolderMenuProps {
  state: ReturnType<typeof useFolderMenu>['open']
  onClose: () => void
  onRename: (folder: NoteFolderRow) => void
  onDelete: (folder: NoteFolderRow) => void
}

/**
 * The folder menu itself: a small pop-up at the pointer for a mouse, a sheet
 * for a finger. Closes on a pick, on Escape, on a click elsewhere, and when
 * the page moves under it.
 */
export function FolderMenu({ state, onClose, onRename, onDelete }: FolderMenuProps) {
  // Kept while the sheet closes, so its title does not blank mid-exit.
  const [last, setLast] = useState(state)
  if (state && state !== last) setLast(state)
  const shown = state ?? last
  const box = useRef<HTMLDivElement>(null)
  const popup = !!state && !state.sheet

  useEffect(() => {
    if (!popup) return
    const el = box.current
    el?.querySelector<HTMLElement>('[role="menuitem"]')?.focus()
    const onDown = (e: MouseEvent) => { if (el && !el.contains(e.target as Node)) onClose() }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') { e.preventDefault(); onClose(); return }
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return
      e.preventDefault()
      const items = [...(el?.querySelectorAll<HTMLElement>('[role="menuitem"]') ?? [])]
      const at = items.indexOf(document.activeElement as HTMLElement)
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus()
    }
    document.addEventListener('mousedown', onDown)
    document.addEventListener('keydown', onKey)
    window.addEventListener('scroll', onClose, true)
    window.addEventListener('resize', onClose)
    return () => {
      document.removeEventListener('mousedown', onDown)
      document.removeEventListener('keydown', onKey)
      window.removeEventListener('scroll', onClose, true)
      window.removeEventListener('resize', onClose)
    }
  }, [popup, onClose])

  const pick = (fn: (f: NoteFolderRow) => void) => () => { const f = shown?.folder; onClose(); if (f) fn(f) }

  return (
    <>
      {popup && state && createPortal(
        <div
          ref={box}
          role="menu"
          aria-label={`${state.folder.name} folder`}
          className="note-menu card-solid fixed z-[260] w-[200px] p-1.5 rounded-xl"
          style={{ left: Math.max(8, Math.min(state.x, window.innerWidth - 208)), top: Math.max(8, Math.min(state.y, window.innerHeight - 100)) }}
        >
          <PopupItem label="Rename folder" onPress={pick(onRename)}><IconEdit size={17} /></PopupItem>
          <PopupItem label="Delete folder" danger onPress={pick(onDelete)}><IconBin size={17} /></PopupItem>
        </div>,
        document.body,
      )}
      <Sheet open={!!state?.sheet} onClose={onClose} title={shown?.folder.name ?? ''}>
        <Card clip className="mb-2">
          <FolderRow label="Rename folder" onPress={pick(onRename)}><IconEdit size={19} /></FolderRow>
          <Divider inset="row" />
          <FolderRow label="Delete folder" danger onPress={pick(onDelete)}><IconBin size={19} /></FolderRow>
        </Card>
      </Sheet>
    </>
  )
}

interface PopupItemProps {
  label: string
  danger?: boolean
  onPress: () => void
  children: React.ReactNode
}

/** A row of the pop-up menu. */
function PopupItem({ label, danger = false, onPress, children }: PopupItemProps) {
  return (
    <button
      type="button"
      role="menuitem"
      onClick={onPress}
      className={`w-full flex items-center gap-2.5 px-2.5 h-10 rounded-lg text-left text-13 font-medium outline-none transition-colors duration-100
        hover:bg-slate-100 dark:hover:bg-white/[0.07] focus-visible:bg-slate-100 dark:focus-visible:bg-white/[0.07]
        ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100'}`}
    >
      <span className={danger ? '' : 'text-slate-500 dark:text-slate-400'}>{children}</span>
      {label}
    </button>
  )
}

export interface NotesViewSheetProps {
  open: boolean
  onClose: () => void
}

/**
 * The Notes list, to taste: what it opens on, and whether the tags show.
 * Each change is made as it is picked.
 */
export function NotesViewSheet({ open, onClose }: NotesViewSheetProps) {
  const [prefs, setPrefs] = useNotesPrefs()
  return (
    <Sheet open={open} onClose={onClose} title="Notes view" footer={<Button block onClick={onClose}>Done</Button>}>
      <SectionLabel>Open Notes to</SectionLabel>
      <Card clip>
        <ChoiceRow label="All notes" hint="Newest first, with your folders in a row along the top"
          on={prefs.start === 'notes'} onPress={() => setPrefs({ start: 'notes' })}><IconNotes size={20} /></ChoiceRow>
        <Divider inset="row" />
        <ChoiceRow label="Folders" hint="Your folders first. Open one to see the notes inside it"
          on={prefs.start === 'folders'} onPress={() => setPrefs({ start: 'folders' })}><IconFolder size={20} /></ChoiceRow>
      </Card>
      <SectionLabel className="mt-5">Show</SectionLabel>
      <Card clip>
        <div className="flex items-center gap-3 px-4 py-3.5">
          <span className="text-slate-500 dark:text-slate-400"><IconTag size={20} /></span>
          <span className="flex-1 min-w-0">
            <span className="block text-14 font-medium text-slate-800 dark:text-slate-100">Tags</span>
            <span className="block text-12 text-slate-500 dark:text-slate-400">A row of the tags in use, to narrow the list</span>
          </span>
          <Switch on={prefs.tags} label="Show tags" onChange={(on: boolean) => setPrefs({ tags: on })} />
        </div>
      </Card>
    </Sheet>
  )
}

interface ChoiceRowProps {
  label: string
  hint: string
  on: boolean
  onPress: () => void
  children: React.ReactNode
}

/** One of two ways, with what it does. */
function ChoiceRow({ label, hint, on, onPress, children }: ChoiceRowProps) {
  return (
    <button type="button" role="radio" aria-checked={on} onClick={onPress}
      className="press press-fade w-full flex items-center gap-3 px-4 py-3.5 text-left active:bg-slate-50 dark:active:bg-white/[0.04]">
      <span className="text-slate-500 dark:text-slate-400">{children}</span>
      <span className="flex-1 min-w-0">
        <span className="block text-14 font-medium text-slate-800 dark:text-slate-100">{label}</span>
        <span className="block text-12 text-slate-500 dark:text-slate-400">{hint}</span>
      </span>
      {on && <span className="text-primary"><IconTick size={18} /></span>}
    </button>
  )
}

export interface FolderNameSheetProps {
  open: boolean
  onClose: () => void
  title: string
  initial?: string
  confirmLabel: string
  /** Says what is wrong (a string) or, returning nothing, that it worked. */
  onSubmit: (name: string) => Promise<string | null | void>
}

/**
 * A sheet that asks for a folder's name: making one, or renaming it.
 */
export function FolderNameSheet({ open, onClose, title, initial = '', confirmLabel, onSubmit }: FolderNameSheetProps) {
  const [name, setName] = useState(initial)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  // Each opening starts from what it was given, and clean.
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) { setName(initial); setError(null); setBusy(false) }
  }

  async function submit() {
    if (busy) return
    if (!name.trim()) { setError('Give it a name'); return }
    setBusy(true)
    try {
      const problem = await onSubmit(name)
      if (problem) { setError(problem); setBusy(false) }
    } catch (e) {
      console.error('[Notes] folder failed:', e)
      setError('Could not save it'); setBusy(false)
    }
  }

  return (
    <Sheet open={open} onClose={onClose} title={title}
      footer={<Button block disabled={busy || !name.trim()} onClick={submit}>{confirmLabel}</Button>}>
      <Field
        label="Name"
        value={name}
        maxLength={FOLDER_MAX}
        placeholder="Work, Ideas, Shopping"
        error={error}
        autoFocus
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setName(e.target.value); setError(null) }}
        onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); submit() } }}
      />
    </Sheet>
  )
}

export interface DeleteFolderSheetProps {
  folder: NoteFolderRow | null
  count: number
  onClose: () => void
  onDeleted: () => void
}

/**
 * Taking a folder away, said plainly: its notes stay.
 */
export function DeleteFolderSheet({ folder, count, onClose, onDeleted }: DeleteFolderSheetProps) {
  const [busy, setBusy] = useState(false)
  // Kept while the sheet closes, so its words do not blank mid-exit.
  const [last, setLast] = useState(folder)
  if (folder && folder !== last) setLast(folder)
  const shown = folder ?? last
  async function go() {
    if (!folder?.id) return
    setBusy(true)
    try { await deleteFolder(folder.id); onDeleted() } finally { setBusy(false) }
  }
  return (
    <Sheet open={!!folder} onClose={onClose} title={`Delete “${shown?.name ?? ''}”?`} dismissible={!busy}
      footer={(
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" disabled={busy} onClick={onClose}>Cancel</Button>
          <Button variant="danger" className="flex-1" disabled={busy} onClick={go}>Delete folder</Button>
        </div>
      )}>
      <p className="text-14 text-slate-600 dark:text-slate-300">
        {count > 0
          ? `The ${count === 1 ? 'note' : `${count} notes`} in it will stay, in All notes. Only the folder goes.`
          : 'It has no notes in it. Only the folder goes.'}
      </p>
    </Sheet>
  )
}

export interface MoveToFolderSheetProps {
  open: boolean
  onClose: () => void
  note: NoteRow
  folders: NoteFolderRow[]
}

/**
 * Filing one note: which folder it is in, or none, or a new one.
 */
export function MoveToFolderSheet({ open, onClose, note, folders }: MoveToFolderSheetProps) {
  const [creating, setCreating] = useState(false)
  const id = note.id as number
  // However it ends, the next opening starts at the list of folders.
  const finish = () => { setCreating(false); onClose() }

  async function put(folder: string | null) {
    await moveNote(id, folder)
    finish()
  }

  if (creating) {
    return (
      <FolderNameSheet open={open} onClose={finish} title="New folder" confirmLabel="Create and move"
        onSubmit={async (name) => {
          const f = await createFolder(name)
          if (!f?.syncId) return 'Could not make the folder'
          await put(f.syncId)
        }} />
    )
  }
  return (
    <Sheet open={open} onClose={finish} title="Move to folder">
      <Card clip>
        <FolderRow label="No folder" on={!note.folder} onPress={() => put(null)}><IconFolder size={19} /></FolderRow>
        {folders.map(f => (
          <div key={f.syncId}>
            <Divider inset="row" />
            <FolderRow label={f.name} on={note.folder === f.syncId} onPress={() => put(f.syncId ?? null)}><IconFolder size={19} /></FolderRow>
          </div>
        ))}
        <Divider inset="row" />
        <FolderRow label="New folder…" accent onPress={() => setCreating(true)}><IconFolderPlus size={19} /></FolderRow>
      </Card>
    </Sheet>
  )
}

interface FolderRowProps {
  label: string
  on?: boolean
  accent?: boolean
  danger?: boolean
  onPress: () => void
  children: React.ReactNode
}

function FolderRow({ label, on = false, accent = false, danger = false, onPress, children }: FolderRowProps) {
  return (
    <button
      type="button"
      onClick={onPress}
      className={`press press-fade w-full flex items-center gap-3 px-4 py-3.5 text-left text-14 font-medium active:bg-slate-50 dark:active:bg-white/[0.04]
        ${accent ? 'text-primary' : danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100'}`}
    >
      <span className={accent || danger ? '' : 'text-slate-500 dark:text-slate-400'}>{children}</span>
      <span className="flex-1 min-w-0 truncate">{label}</span>
      {on && <span className="text-primary"><IconTick size={18} /></span>}
    </button>
  )
}

export interface TagsSheetProps {
  open: boolean
  onClose: () => void
  note: NoteRow
  /** Every note, for the tags in use. */
  all: NoteRow[]
}

/**
 * One note's tags: the ones it has, with a way to take each off; a field to
 * add one; and the tags the other notes use, to add with a tap. Every change
 * is saved as it is made.
 */
export function TagsSheet({ open, onClose, note, all }: TagsSheetProps) {
  const id = note.id as number
  const tags = useMemo(() => note.tags ?? [], [note.tags])
  const [draft, setDraft] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [wasOpen, setWasOpen] = useState(open)
  if (open !== wasOpen) {
    setWasOpen(open)
    if (open) { setDraft(''); setError(null) }
  }
  const suggestions = useMemo(() => tagCounts(all).filter(t => !tags.includes(t.tag)).slice(0, 12), [all, tags])

  /** raw: one tag, or several with commas. */
  async function add(raw: string) {
    const made = raw.split(/[,\n]/).map(normalizeTag).filter(Boolean)
    if (!made.length) { setError(raw.trim() ? 'Use letters and numbers' : null); return }
    const next = [...tags]
    for (const t of made) if (!next.includes(t)) next.push(t)
    if (next.length > MAX_TAGS) { setError(`A note holds ${MAX_TAGS} tags at most`); return }
    await setNoteTags(id, next)
    setDraft(''); setError(null)
  }
  const remove = (tag: string) => setNoteTags(id, tags.filter(t => t !== tag))

  return (
    <Sheet open={open} onClose={onClose} title="Tags" footer={<Button block onClick={onClose}>Done</Button>}>
      <Field
        label="Add a tag"
        value={draft}
        maxLength={TAG_MAX + 8}
        placeholder="payday, ideas, to-buy"
        error={error}
        hint={error ? null : `${tags.length} of ${MAX_TAGS}`}
        right={draft.trim() ? <button type="button" className="text-13 font-semibold text-primary" onClick={() => add(draft)}>Add</button> : null}
        onChange={(e: React.ChangeEvent<HTMLInputElement>) => { setDraft(e.target.value); setError(null) }}
        onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') { e.preventDefault(); add(draft) } }}
      />
      {tags.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2" aria-label="On this note">
          {tags.map(t => (
            <button key={t} type="button" onClick={() => remove(t)} aria-label={`Remove ${t}`}
              className="press press-fade inline-flex items-center gap-1.5 h-8 pl-3 pr-2.5 rounded-full text-13 font-semibold bg-primary text-on-primary">
              #{t} <IconClose size={13} />
            </button>
          ))}
        </div>
      )}
      {suggestions.length > 0 && (
        <div className="mt-5">
          <p className="mb-2 text-12 font-semibold text-slate-500 dark:text-slate-400">Your tags</p>
          <div className="flex flex-wrap gap-2">
            {suggestions.map(s => (
              <button key={s.tag} type="button" onClick={() => add(s.tag)} aria-label={`Add ${s.tag}`}
                className="press press-fade inline-flex items-center gap-1.5 h-8 pl-3 pr-2.5 rounded-full text-13 font-semibold bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300">
                #{s.tag} <IconAdd size={13} />
              </button>
            ))}
          </div>
        </div>
      )}
    </Sheet>
  )
}

export interface FilingPillsProps {
  folderName: string | null
  tags: string[]
  onFolder: () => void
  onTags: () => void
}

/**
 * Where an open note is filed, under its date: its folder and its tags, each
 * opening the sheet that changes it. Nothing at all for a note with neither.
 */
export function FilingPills({ folderName, tags, onFolder, onTags }: FilingPillsProps) {
  if (!folderName && !tags.length) return null
  const pill = 'press press-fade inline-flex items-center gap-1.5 h-7 px-3 rounded-full text-12 font-semibold'
  return (
    <div className="px-5 mb-3 flex flex-wrap justify-center gap-1.5">
      {folderName && (
        <button type="button" onClick={onFolder} className={`${pill} bg-primary/[0.08] text-primary dark:bg-primary/[0.14]`}>
          <IconFolder size={13} /> {folderName}
        </button>
      )}
      {tags.map(t => (
        <button key={t} type="button" onClick={onTags} className={`${pill} bg-slate-100 text-slate-600 dark:bg-white/[0.07] dark:text-slate-300`}>
          #{t}
        </button>
      ))}
    </div>
  )
}

