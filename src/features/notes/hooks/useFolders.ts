import { useTables } from '@/shared/hooks/useTable'

import type { NoteFolderRow } from '@/types'

/** The folders, by name; undefined until read. */
export function useFolders(): NoteFolderRow[] | undefined {
  return useTables(['note_folders'], rows => [...rows].sort((a, b) => a.name.localeCompare(b.name)))
}
