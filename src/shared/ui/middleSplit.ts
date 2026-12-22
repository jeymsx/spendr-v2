import { graphemes } from '@/shared/lib/graphemes'

/** The most characters kept at the end of a long name. */
export const TAIL = 12

/**
 * A name in two parts, for MiddleTruncate: the start, which may be cut, and
 * the end, which never is. The end starts at a word where it can, so it reads
 * "… 2nd floor" and not "… ment, 2nd floor". A name not much longer than its
 * end is left whole (`tail` is ''), since cutting it would hide almost nothing.
 */
export function middleSplit(text: string, most: number = TAIL): { head: string; tail: string } {
  const chars = graphemes(text)
  if (chars.length <= most * 2) return { head: text, tail: '' }
  let from = chars.length - most
  const space = chars.indexOf(' ', from - 1)
  // One letter alone says too little, so a last word that short keeps its neighbour.
  if (space >= 0 && chars.length - space > 3) from = space + 1
  return { head: chars.slice(0, from).join(''), tail: chars.slice(from).join('') }
}
