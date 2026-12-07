import { useState } from 'react'

import { IconFolder, IconFolderPlus } from '@/features/notes/components/Icons'
import { createFolder } from '@/features/notes/lib/noteFolders'
import { moveNote } from '@/features/notes/lib/notes'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import Sheet from '@/shared/ui/Sheet'

import { FolderNameSheet } from './FolderNameSheet'
import FolderRow from './FolderRow'

import type { NoteFolderRow, NoteRow } from '@/types'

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
  const finish = () => {
    setCreating(false)
    onClose()
  }

  async function put(folder: string | null) {
    await moveNote(id, folder)
    finish()
  }

  if (creating) {
    return (
      <FolderNameSheet
        open={open}
        onClose={finish}
        title="New folder"
        confirmLabel="Create and move"
        onSubmit={async name => {
          const f = await createFolder(name)
          if (!f?.syncId) return 'Could not make the folder'
          await put(f.syncId)
        }}
      />
    )
  }
  return (
    <Sheet open={open} onClose={finish} title="Move to folder">
      <Card clip>
        <FolderRow label="No folder" on={!note.folder} onPress={() => put(null)}>
          <IconFolder size={19} />
        </FolderRow>
        {folders.map(f => (
          <div key={f.syncId}>
            <Divider inset="row" />
            <FolderRow label={f.name} on={note.folder === f.syncId} onPress={() => put(f.syncId ?? null)}>
              <IconFolder size={19} />
            </FolderRow>
          </div>
        ))}
        <Divider inset="row" />
        <FolderRow label="New folder…" accent onPress={() => setCreating(true)}>
          <IconFolderPlus size={19} />
        </FolderRow>
      </Card>
    </Sheet>
  )
}
