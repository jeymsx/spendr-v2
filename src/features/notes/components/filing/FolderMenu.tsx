import { IconBin, IconEdit } from '@/features/notes/components/Icons'
import Menu, { MenuItem, MenuSep } from '@/shared/ui/Menu'

import type { useFolderMenu } from '@/features/notes/hooks/useFolderMenu'
import type { NoteFolderRow } from '@/types'

export interface FolderMenuProps {
  state: ReturnType<typeof useFolderMenu>['open']
  onClose: () => void
  onRename: (folder: NoteFolderRow) => void
  onDelete: (folder: NoteFolderRow) => void
}

/** A folder's menu, beside the folder: Rename, Delete. */
export function FolderMenu({ state, onClose, onRename, onDelete }: FolderMenuProps) {
  const folder = state?.folder
  return (
    <Menu at={state?.at ?? null} onClose={onClose} align={state?.align} label={folder ? `${folder.name} folder` : ''}>
      <MenuItem icon={<IconEdit size={18} />} onSelect={() => folder && onRename(folder)}>
        Rename folder
      </MenuItem>
      <MenuSep />
      <MenuItem icon={<IconBin size={18} />} danger onSelect={() => folder && onDelete(folder)}>
        Delete folder
      </MenuItem>
    </Menu>
  )
}
