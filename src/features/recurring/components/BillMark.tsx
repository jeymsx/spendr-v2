import CategoryGlyph, { type GlyphCat } from '@/features/categories/components/CategoryGlyph'
import { billBrandKey, BILL_BRAND_COLORS, OWN_COLOURS } from '@/features/recurring/lib/billBrands'
import { IconTransferUI } from '@/shared/components/Icons'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'

/**
 * A bill's own logo, where one is known, and its category glyph otherwise.
 *
 * Drop-in art, the same arrangement the account cards use: files live in
 * src/assets/bill-logos/<slug>.svg and are picked up at build time, so
 * adding a brand is adding a file. See that folder's README for where the
 * committed ones came from and what to do about the ones no icon set has -
 * Meralco, Maynilad, Globe - which is the same seam, just unlicensed.
 *
 * The mark keeps the brand's real colour on a white chip; billBrands.ts has
 * the measurements behind that. Unknown names fall through to exactly what
 * this row drew before, so nothing regresses for a bill called "Gym".
 */

const LOGOS = import.meta.glob<string>('@/assets/bill-logos/*.svg', {
  eager: true,
  query: '?raw',
  import: 'default',
})

const BY_SLUG = Object.fromEntries(
  Object.entries(LOGOS).map(([path, svg]) => [
    path
      .split('/')
      .pop()!
      .replace(/\.svg$/, ''),
    svg,
  ]),
)

export interface BillMarkProps {
  name?: string | null
  cat?: GlyphCat | null
  size?: number
  boxClass?: string
  dim?: boolean
  /** A recurring transfer: two arrows on the accent, the way a transfer
   *  template is drawn, rather than a brand or a category it does not have. */
  transfer?: boolean
}

export default function BillMark({
  name,
  cat,
  size = 20,
  boxClass = '',
  dim = false,
  transfer = false,
}: BillMarkProps) {
  if (transfer) {
    return (
      <span
        className={`shrink-0 flex items-center justify-center text-primary
          bg-primary/[0.10] dark:bg-primary/[0.16] ${boxClass}`}
        style={{ opacity: dim ? 0.55 : 1 }}
      >
        <IconTransferUI size={size} />
      </span>
    )
  }

  const key = billBrandKey(name)
  const svg = key ? BY_SLUG[key] : null

  if (svg) {
    return (
      <span
        className={`bill-mark${OWN_COLOURS.has(key!) ? ' bill-mark-own' : ''} shrink-0 flex items-center justify-center
          bg-white border border-slate-200/70 dark:border-white/10 ${boxClass}`}
        style={{ color: BILL_BRAND_COLORS[key!] ?? '#0f172a', opacity: dim ? 0.55 : 1 }}
      >
        <span className="block" style={{ width: size, height: size }} dangerouslySetInnerHTML={{ __html: svg }} />
      </span>
    )
  }

  // No art for this one. The tinted tile the row has always drawn.
  return (
    <span
      className={`shrink-0 flex items-center justify-center text-lg ${boxClass}`}
      style={{ backgroundColor: (cat?.color ?? CATEGORY_FALLBACK) + (dim ? '14' : '20') }}
    >
      <CategoryGlyph cat={cat} size={size} emoji="🔁" />
    </span>
  )
}
