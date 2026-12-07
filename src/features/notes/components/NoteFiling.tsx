import { useRef } from 'react'

import { useDropTargets } from '@/features/notes/hooks/useDropTargets'
import { useWheelAcross } from '@/features/notes/hooks/useWheelAcross'
import FadeScroller from '@/shared/components/FadeScroller'
import { IconChevronLeft, IconChevronRight, IconNotes } from '@/shared/components/Icons'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import IconButton from '@/shared/ui/IconButton'
import { RAIL_TOUCH } from '@/shared/ui/Rail'

import { IconFolder, IconFolderPlus, IconMore } from './Icons'

import type { FolderMenuBind } from '@/features/notes/hooks/useFolderMenu'
import type { NoteFolderRow } from '@/types'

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
 * This file has the rails, the list of folders and an open folder's header;
 * the folder menu and the sheets that file a note are in filing/.
 */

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
    <FadeScroller
      ref={ref}
      axis="x"
      fade={32}
      aria-label={label}
      className={`flex ${gap} px-5 py-1`}
      style={RAIL_TOUCH}
    >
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
      className={`press press-fade shrink-0 inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap transition-colors duration-quick ${size} ${look} ${className}`}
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
export function FolderChips({
  folders,
  counts,
  total,
  active,
  onOpen,
  onNewFolder,
  onDropNote,
  bind,
}: FolderChipsProps) {
  const target = useDropTargets(onDropNote)
  return (
    <div className="note-filing mb-1">
      <FeatherRail label="Folders">
        <Chip on={active === 'all'} onClick={() => onOpen('all')} {...target('all', null)}>
          All notes <Count n={total} />
        </Chip>
        {folders.map(f => (
          <Chip
            key={f.syncId}
            on={active === f.syncId}
            onClick={() => onOpen(String(f.syncId))}
            {...target(String(f.syncId), f.syncId ?? null)}
            {...bind(f)}
          >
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
  tags: Array<{ tag: string; count: number }>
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
      {count != null && (
        <span className="text-13 font-medium tabular-nums text-slate-400 dark:text-slate-500">{count}</span>
      )}
      {!accent && (
        <span className="text-slate-300 dark:text-slate-600">
          <IconChevronRight size={16} />
        </span>
      )}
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
        <NavRow
          icon={<IconNotes size={20} />}
          label="All notes"
          count={total}
          onPress={() => onOpen('all')}
          {...target('all', null)}
        />
        {folders.map(f => (
          <div key={f.syncId}>
            <Divider inset="row" />
            <NavRow
              icon={<IconFolder size={20} />}
              label={f.name}
              count={counts.get(String(f.syncId)) ?? 0}
              onPress={() => onOpen(String(f.syncId))}
              {...target(String(f.syncId), f.syncId ?? null)}
              {...bind(f)}
            />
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
        <button
          type="button"
          onClick={onBack}
          className="press press-fade inline-flex items-center gap-0.5 h-8 pl-1 pr-2 rounded-full text-14 font-semibold text-primary active:opacity-60"
        >
          <IconChevronLeft size={18} /> Folders
        </button>
        <span className="flex-1" />
        {onMore && <FolderOptionsButton onPress={onMore} />}
      </div>
      <h2 className="mt-1 text-22 font-bold tracking-tight text-slate-900 dark:text-white truncate">{name}</h2>
      <p className="text-13 text-slate-500 dark:text-slate-400 tabular-nums">
        {count} {count === 1 ? 'note' : 'notes'}
      </p>
    </div>
  )
}

export interface FolderOptionsButtonProps {
  onPress: (el: HTMLElement) => void
}

/** The button beside an open folder that opens its menu. */
export function FolderOptionsButton({ onPress }: FolderOptionsButtonProps) {
  return (
    <IconButton
      label="Folder options"
      size="sm"
      aria-haspopup="menu"
      onClick={(e: React.MouseEvent<HTMLElement>) => onPress(e.currentTarget)}
    >
      <IconMore size={17} />
    </IconButton>
  )
}
