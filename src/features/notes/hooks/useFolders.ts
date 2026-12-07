import db from '@/db/db'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'

import type { NoteFolderRow } from '@/types'

/** The folders, by name; undefined until read. */
export function useFolders(): NoteFolderRow[] | undefined {
  return useLiveQuery(
    async () => (await db.note_folders.toArray()).sort((a, b) => a.name.localeCompare(b.name)),
    [],
    undefined,
  )
}
