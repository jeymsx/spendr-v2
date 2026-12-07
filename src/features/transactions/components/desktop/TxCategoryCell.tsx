import { isLoanPayment } from '@/features/accounts/lib/loans'
import { canRecategorize } from '@/features/transactions/lib/shared'
import { txGlyphCat } from '@/features/transactions/lib/txRow'
import { QUIET } from '@/shared/lib/tones'
import { CategoryTile } from '@/shared/ui/desktop/Display'
import { IChevronDown } from '@/shared/ui/desktop/Icons'
import Popover, { MenuItem, MenuLabel } from '@/shared/ui/desktop/Popover'

import type { GlyphCategory } from '@/features/transactions/lib/txRow'
import type { Row } from '@/features/transactions/lib/webTxTable'
import type { Category } from '@/types'

/**
 * What a row is filed under, and the way to file it elsewhere - a menu of
 * the categories of its own kind. Rows the app files itself (a fee, a debt
 * settled, a correction) and transfers show theirs, unchangeable.
 */
interface CategoryCellProps {
  tx: Row
  categories: Category[]
  catMap: Record<string, GlyphCategory>
  onPick: (c: Category) => void
}

export function TxCategoryCell({ tx, categories, catMap, onPick }: CategoryCellProps) {
  if (tx.type === 'transfer') {
    return <span className="d-cell-faint">{isLoanPayment(tx) ? 'Loan payment' : 'Transfer'}</span>
  }
  const cat = txGlyphCat(tx, catMap)
  const label = cat?.name ?? tx.category ?? '—'
  if (!canRecategorize(tx)) {
    return (
      <span className="inline-flex items-center gap-1.5 d-cell-muted min-w-0">
        <span className="d-swatch rounded-full" style={{ background: cat?.color ?? QUIET }} />
        <span className="truncate">{label}</span>
      </span>
    )
  }
  const options = categories
    .filter(c => c.type === (tx.type === 'inflow' ? 'inflow' : 'expense'))
    .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name))
  return (
    <Popover
      role="menu"
      label={`Category for ${tx.description || label}`}
      width={230}
      trigger={
        <button
          type="button"
          data-stop
          className="group inline-flex items-center gap-1.5 max-w-full h-8 px-2.5 -mx-2.5 rounded-full hover:bg-[var(--d-hover)] text-[var(--d-text-2)] hover:text-[var(--d-text)]"
        >
          <span className="d-swatch rounded-full" style={{ background: cat?.color ?? QUIET }} />
          <span className="truncate">{label}</span>
          <IChevronDown size={12} className="opacity-0 group-hover:opacity-70 shrink-0" />
        </button>
      }
    >
      <div className="max-h-[320px] overflow-y-auto">
        <MenuLabel>File under</MenuLabel>
        {options.map(c => (
          <MenuItem
            key={c.id}
            icon={<CategoryTile cat={c} size="sm" />}
            checked={c.name === tx.category}
            onSelect={() => onPick(c)}
          >
            {c.name}
          </MenuItem>
        ))}
      </div>
    </Popover>
  )
}
