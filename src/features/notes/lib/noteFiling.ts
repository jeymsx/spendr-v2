/**
 * How notes are filed: in a folder, and under tags (features/notes/lib/notes.ts writes
 * them, features/notes/components/Notes.tsx reads them).
 *
 * A folder is a name, and a note is in at most one - it holds the folder's
 * syncId (`folder`). A tag is a word, a note holds any number of them
 * (`tags`), and a word is the same word however it was typed: "Pay Day",
 * "#pay-day" and "pay day" are one tag, `pay-day`. Nothing here touches the
 * database or the clock.
 */

// What a tag is as a word is shared with the ledger's tags.
export { MAX_TAGS, TAG_MAX, cleanTags, normalizeTag, tagCounts } from '@/shared/lib/tagWords'

/** Longest a folder's name is kept, in characters. */
export const FOLDER_MAX = 40

/** A folder's name as it is kept: trimmed, one space between words. */
export function normalizeFolderName(raw: unknown) {
  return String(raw ?? '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, FOLDER_MAX)
}

/**
 * How many notes each folder holds, by the folder's syncId. A note whose
 * folder is gone counts for none.
 */
export function folderCounts(notes: Array<{ folder?: string | null }>): Map<string, number> {
  const n = new Map<string, number>()
  for (const note of notes) if (note.folder) n.set(note.folder, (n.get(note.folder) ?? 0) + 1)
  return n
}

/**
 * The notes a view of the list shows: all of them, or those in one folder,
 * and - narrowing either - those under one tag.
 *
 * @param view  `folder` is 'all' or a folder's syncId
 */
export function inView<T extends { folder?: string | null; tags?: string[] }>(
  notes: T[],
  { folder = 'all', tag = null }: { folder?: string; tag?: string | null } = {},
): T[] {
  return notes.filter(n => (folder === 'all' || n.folder === folder) && (!tag || (n.tags ?? []).includes(tag)))
}
