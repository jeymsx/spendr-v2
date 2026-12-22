/**
 * Which of a table's columns fit the room it has.
 *
 * A column with no width of its own (a bill's name, a description) shares
 * what the others leave, and is what a person reads first. So when that would
 * fall under FLEX_MIN, the columns marked `optional` step out one at a time,
 * the leftmost first and any marked 'last' after the others, until it does
 * not. Nothing else ever steps out, and a table whose other columns fill its
 * room leaves the name none at all, so mark enough of them optional for the
 * narrowest place the table is put.
 */

/** The least a column with no width of its own is left with, padding included. */
export const FLEX_MIN = 190
/** The checkbox column: the box, and the cell's padding either side. */
export const CHECK_WIDTH = 56

export interface FitColumn {
  width?: number | string
  optional?: boolean | 'last'
}

/** A column's width in pixels: a number as it is, '26%' of the room, or null for one that shares. */
function px(width: number | string | undefined, room: number): number | null {
  if (typeof width === 'number') return width
  if (width?.endsWith('%')) return (parseFloat(width) / 100) * room
  return null
}

/**
 * The columns to draw. `room` is the width the table has, or 0 before it has
 * been measured (and in tests, which have no layout), when all of them show.
 */
export function fitColumns<C extends FitColumn>(columns: C[], room: number, selectable = false): C[] {
  if (!(room > 0)) return columns
  let left = columns
  for (;;) {
    const need = left.reduce((sum, c) => sum + (px(c.width, room) ?? FLEX_MIN), selectable ? CHECK_WIDTH : 0)
    if (need <= room) return left
    let out = left.findIndex(c => c.optional === true)
    if (out < 0) out = left.findIndex(c => c.optional)
    if (out < 0) return left
    left = left.filter((_, i) => i !== out)
  }
}
