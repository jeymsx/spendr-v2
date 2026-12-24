/**
 * What a tag is, as a word: shared by notes (features/notes/lib/noteFiling.ts)
 * and by the ledger (features/tags/lib/tags.ts). A word is the same word
 * however it was typed: "Pay Day", "#pay-day" and "pay day" are one tag,
 * `pay-day`. The two keep their own lists; only the spelling is shared.
 */

/** Most tags one note or entry holds, and longest one, in characters. */
export const MAX_TAGS = 8
export const TAG_MAX = 24

/**
 * A tag as it is kept: lower case, no leading #, words joined by a dash,
 * letters and digits and nothing else. Empty if nothing is left of it.
 */
export function normalizeTag(raw: unknown) {
  return String(raw ?? '')
    .normalize('NFC')
    .toLowerCase()
    .replace(/^#+/, '')
    .replace(/[\s_]+/g, '-')
    .replace(/[^\p{L}\p{N}-]/gu, '')
    .replace(/-{2,}/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, TAG_MAX)
    .replace(/-+$/g, '')
}

/**
 * A list of tags as it is kept: each normalised, none twice, none empty, no
 * more than MAX_TAGS - the first ones win.
 */
export function cleanTags(list: unknown): string[] {
  const out: string[] = []
  for (const raw of Array.isArray(list) ? (list as unknown[]) : []) {
    const tag = normalizeTag(raw)
    if (tag && !out.includes(tag) && out.length < MAX_TAGS) out.push(tag)
  }
  return out
}

/**
 * Every tag in use and how many rows carry it, the most used first and
 * then by name.
 */
export function tagCounts(rows: Array<{ tags?: string[] | null }>): Array<{ tag: string; count: number }> {
  const n = new Map<string, number>()
  for (const row of rows) for (const tag of new Set(row.tags ?? [])) n.set(tag, (n.get(tag) ?? 0) + 1)
  return [...n.entries()]
    .map(([tag, count]) => ({ tag, count }))
    .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag))
}
