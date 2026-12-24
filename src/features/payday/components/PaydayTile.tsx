import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconBank, IconCard, IconCashUI, IconLock, IconWallet } from '@/shared/components/Icons'
import { ACCENT, CATEGORY_FALLBACK, CAVEAT, MONEY_IN } from '@/shared/lib/tones'

import type { LeftRow } from '@/features/payday/lib/leftWords'

/** What leads each line of the payday sum, the same in the plan and in what it adds up to. */
export interface PaydayTileProps {
  kind: LeftRow['kind'] | 'left'
  /** An added line's own name: "Groceries" wears the groceries glyph. */
  name?: string
}

export default function PaydayTile({ kind, name }: PaydayTileProps) {
  // Named as categories, so they wear the glyph and the colour people know them by.
  if (kind === 'bills') return <CategoryTile cat={{ name: 'Bills', color: 'var(--color-red-400)' }} />
  if (kind === 'line') return <CategoryTile cat={{ name, color: 'var(--color-violet-400)' }} emoji="📌" />
  const [color, icon] = {
    money: [MONEY_IN, <IconCashUI key="i" size={19} />],
    keep: [CATEGORY_FALLBACK, <IconLock key="i" size={18} />],
    card: [CAVEAT, <IconCard key="i" size={19} />],
    savings: [MONEY_IN, <IconBank key="i" size={19} />],
    floor: [CATEGORY_FALLBACK, <IconLock key="i" size={18} />],
    left: [ACCENT, <IconWallet key="i" size={19} />],
  }[kind] as [string, React.ReactNode]
  return (
    <CategoryTile color={color}>
      <span className="cat-glyph">{icon}</span>
    </CategoryTile>
  )
}
