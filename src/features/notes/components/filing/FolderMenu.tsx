import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { IconBin, IconEdit } from '@/features/notes/components/Icons'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import Sheet from '@/shared/ui/Sheet'

import FolderRow from './FolderRow'

import type { useFolderMenu } from '@/features/notes/hooks/useFolderMenu'
import type { NoteFolderRow } from '@/types'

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
    const onDown = (e: MouseEvent) => {
      if (el && !el.contains(e.target as Node)) onClose()
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault()
        onClose()
        return
      }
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

  const pick = (fn: (f: NoteFolderRow) => void) => () => {
    const f = shown?.folder
    onClose()
    if (f) fn(f)
  }

  return (
    <>
      {popup &&
        state &&
        createPortal(
          <div
            ref={box}
            role="menu"
            aria-label={`${state.folder.name} folder`}
            className="note-menu card-solid fixed z-[260] w-[200px] p-1.5 rounded-xl"
            style={{
              left: Math.max(8, Math.min(state.x, window.innerWidth - 208)),
              top: Math.max(8, Math.min(state.y, window.innerHeight - 100)),
            }}
          >
            <PopupItem label="Rename folder" onPress={pick(onRename)}>
              <IconEdit size={17} />
            </PopupItem>
            <PopupItem label="Delete folder" danger onPress={pick(onDelete)}>
              <IconBin size={17} />
            </PopupItem>
          </div>,
          document.body,
        )}
      <Sheet open={!!state?.sheet} onClose={onClose} title={shown?.folder.name ?? ''}>
        <Card clip className="mb-2">
          <FolderRow label="Rename folder" onPress={pick(onRename)}>
            <IconEdit size={19} />
          </FolderRow>
          <Divider inset="row" />
          <FolderRow label="Delete folder" danger onPress={pick(onDelete)}>
            <IconBin size={19} />
          </FolderRow>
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
      className={`w-full flex items-center gap-2.5 px-2.5 h-10 rounded-lg text-left text-13 font-medium outline-none press press-fade
        hover:bg-slate-100 dark:hover:bg-white/[0.07] focus-visible:bg-slate-100 dark:focus-visible:bg-white/[0.07]
        active:bg-slate-200/70 dark:active:bg-white/[0.1]
        ${danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100'}`}
    >
      <span className={danger ? '' : 'text-slate-500 dark:text-slate-400'}>{children}</span>
      {label}
    </button>
  )
}
