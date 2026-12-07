import { useState } from 'react'

import { deleteFolder } from '@/features/notes/lib/noteFolders'
import Button from '@/shared/ui/Button'
import Sheet from '@/shared/ui/Sheet'

import type { NoteFolderRow } from '@/types'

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
    try {
      await deleteFolder(folder.id)
      onDeleted()
    } finally {
      setBusy(false)
    }
  }
  return (
    <Sheet
      open={!!folder}
      onClose={onClose}
      title={`Delete “${shown?.name ?? ''}”?`}
      dismissible={!busy}
      footer={
        <div className="flex gap-3">
          <Button variant="secondary" className="flex-1" disabled={busy} onClick={onClose}>
            Cancel
          </Button>
          <Button variant="danger" className="flex-1" disabled={busy} onClick={go}>
            Delete folder
          </Button>
        </div>
      }
    >
      <p className="text-14 text-slate-600 dark:text-slate-300">
        {count > 0
          ? `The ${count === 1 ? 'note' : `${count} notes`} in it will stay, in All notes. Only the folder goes.`
          : 'It has no notes in it. Only the folder goes.'}
      </p>
    </Sheet>
  )
}
