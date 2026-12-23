import BrandMark from '@/features/accounts/components/BrandMark'
import { BrandSquare } from '@/features/accounts/components/HoldingTile'
import { accountBrand } from '@/features/accounts/lib/accountBrands'
import { normalizeDesign } from '@/features/accounts/lib/cardDesigns'
import BillMark from '@/features/recurring/components/BillMark'

import type { DayMark } from '@/features/recurring/lib/billMonth'

/** On a day of the calendar, or leading a row. */
const SIZE = {
  day: { box: 32, mark: 18, face: 13, shape: 'w-8 h-8 rounded-full', square: 'rounded-full!' },
  row: { box: 40, mark: 20, face: 16, shape: 'w-10 h-10 rounded-2xl', square: 'rounded-2xl' },
}

interface MarkIconProps {
  mark: DayMark
  size: keyof typeof SIZE
}

/**
 * What a day's mark is drawn as: the bill's own logo, the card's face as its
 * statement row has it, or the lender's square. On an opaque ground, so a
 * tinted one reads the same on a picked day's blue.
 */
export default function MarkIcon({ mark, size }: MarkIconProps) {
  const { box, mark: glyph, face, shape, square } = SIZE[size]
  if (mark.account && mark.kind === 'card') {
    const brand = accountBrand(mark.account)
    return (
      <span
        className={`acct-card shrink-0 flex items-center justify-center text-white ${shape}`}
        style={{ '--card-from': brand.from, '--card-to': brand.to } as React.CSSProperties}
        data-design={normalizeDesign(mark.account.design)}
        aria-hidden="true"
      >
        <BrandMark mark={brand.mark} size={face} className="opacity-95" />
      </span>
    )
  }
  return (
    <span className={`block shrink-0 bg-panel ${shape}`}>
      {mark.account ? (
        <BrandSquare acct={mark.account} size={box} className={square} />
      ) : (
        <BillMark
          name={mark.name}
          cat={mark.rec?._cat}
          transfer={mark.kind === 'transfer'}
          size={glyph}
          boxClass={shape}
        />
      )}
    </span>
  )
}
