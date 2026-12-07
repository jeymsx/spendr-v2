import { readableInk } from '@/shared/lib/color'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'

import CategoryGlyph, { type GlyphCat } from './CategoryGlyph'

/**
 * A category as a tile: its glyph on a wash of its own colour.
 *
 * Every row that stands for a category, a transaction or a notification wears
 * one. It was written out by hand nineteen times in four sizes, each with its
 * own copy of the grey a row with no category falls back to; the sizes are
 * named here now, with the radius each has always had.
 *
 * ── The picker's tile ──
 *
 * Two screens choose a category and they were choosing it from two different
 * objects - a 50px tile in a row you swipe on the add form, a 44px tile in a
 * four-column grid in the sheet that edits a transaction. Same question, same
 * list, two sizes, two label colours, two ideas of what "selected" looks
 * like. `size={50} label` is that tile, the name underneath it; the caller
 * owns only the box it sits in.
 *
 * ── The selected state lives in CSS ──
 *
 * `.cat-tile[data-on]` in index.css fills the tile with the category's own
 * colour and inks the glyph against it. --cat-ink has to be solved per colour
 * in JS - white clears 4.26:1 on the violet and 1.78:1 on the light orange -
 * which is why the style attribute carries two custom properties rather than
 * one. See shared/lib/color.ts.
 *
 * Rows use `.cat-tile` without data-on, and so keep the 14% wash they have
 * always had.
 */
export type CategoryTileSize = 32 | 36 | 40 | 48 | 50

/** Each size with the corner it has always had: 12px up to 36, 16px from 40. */
const BOX: Record<CategoryTileSize, string> = {
  32: 'w-8 h-8 rounded-xl',
  36: 'w-9 h-9 rounded-xl',
  40: 'w-10 h-10 rounded-2xl',
  48: 'w-12 h-12 rounded-2xl',
  50: 'w-[50px] h-[50px] rounded-[15px] text-[23px] leading-none',
}

/** The two places whose corner is not their size's: the computer's wish row
 *  (12px at 40) and the help centre's topic header (18px at 48). */
const CORNER = {
  12: 'rounded-xl',
  18: 'rounded-[18px]',
} as const

export interface CategoryTileProps {
  /** The category: its glyph, and its colour unless `color` says otherwise. */
  cat?: GlyphCat | null
  /**
   * The tile's colour when it is not the category's: a tone, the accent.
   * `null` sets none at all, which leaves the tile's own slate - lighter
   * than CATEGORY_FALLBACK at night - for a kind nobody knows.
   */
  color?: string | null
  size?: CategoryTileSize
  corner?: keyof typeof CORNER
  /** The glyph's size in px. */
  glyph?: number
  /** What to draw for a row with no category (see CategoryGlyph). */
  emoji?: string
  /** Selected, in a picker: filled with the colour. */
  on?: boolean
  /** Faded, for something gone or decided: the opacity, 0.6 or 0.7. */
  dim?: 0.6 | 0.7
  /** The name underneath, for the picker's tile. */
  label?: boolean
  /** Draw this instead of the category's glyph. Give it `.cat-glyph`. */
  children?: React.ReactNode
}

export default function CategoryTile({
  cat,
  color,
  size = 40,
  corner,
  glyph = 20,
  emoji = '💸',
  on = false,
  dim,
  label = false,
  children,
}: CategoryTileProps) {
  const tone = color === undefined ? (cat?.color ?? CATEGORY_FALLBACK) : color
  const box = corner ? BOX[size].replace(/rounded-\S+/, CORNER[corner]) : BOX[size]
  const style: Record<string, string | number> = {}
  if (tone !== null) style['--cat-color'] = tone
  /* Only the picker's tiles solve their ink, and always, so selecting one
     changes only data-on. A selected row tile (the help centre's done step)
     keeps .cat-tile's white, and `color` may be a var() readableInk cannot read. */
  if (label && tone !== null) style['--cat-ink'] = readableInk(tone)
  const tile = (
    // aria-hidden: the name is beside or under it, and a screen reader
    // reading the emoji as well announces the category twice.
    <span
      aria-hidden="true"
      data-on={label ? on : on ? 'true' : undefined}
      // shrink-0 keeps a row's tile square beside a long name; the picker's
      // tile stands in a column of its own and never had it.
      className={`cat-tile ${box} flex items-center justify-center ${label ? '' : 'shrink-0'} ${dim === 0.6 ? 'opacity-60' : dim === 0.7 ? 'opacity-70' : ''}`}
      style={tone === null ? undefined : (style as React.CSSProperties)}
    >
      {children ?? <CategoryGlyph cat={cat} size={glyph} emoji={emoji} />}
    </span>
  )
  if (!label) return tile
  return (
    <>
      {tile}

      {/* One line, clipped.

          This was line-clamp-2, on the reasoning that "Transfer Fee" reads
          better over two lines than as "Transfer…". True of the label on its
          own, and wrong for the row: every tile reserves the height of the
          tallest, so ONE two-word category made the whole rail taller and
          left an awkward gap under it on any screen that puts something
          directly below.

          A rail of tiles is scanned by glyph and colour - the word is
          confirmation, not identification - so a clipped tail costs less than
          a row that changes height depending on which categories exist. */}
      <span
        className={[
          'text-10 leading-tight text-center w-full truncate',
          on ? 'font-semibold text-slate-900 dark:text-white' : 'font-medium text-slate-500 dark:text-slate-400',
        ].join(' ')}
      >
        {cat?.name}
      </span>
    </>
  )
}
