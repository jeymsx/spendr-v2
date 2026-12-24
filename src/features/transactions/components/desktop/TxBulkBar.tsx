import { isLoanPayment, unfoldLoanPayment } from '@/features/accounts/lib/loans'
import TagMenu from '@/features/tags/components/desktop/TagMenu'
import { canTag } from '@/features/tags/lib/tags'
import { totalsOf } from '@/features/transactions/lib/dayTotals'
import { canRecategorize } from '@/features/transactions/lib/shared'
import { fmt } from '@/shared/lib/money/money'
import Btn from '@/shared/ui/desktop/Button'
import { CategoryTile } from '@/shared/ui/desktop/Display'
import { IChevronDown, IGrid, IHash, ITrash, IX } from '@/shared/ui/desktop/Icons'
import Popover, { MenuItem, MenuLabel } from '@/shared/ui/desktop/Popover'

import type { Row } from '@/features/transactions/lib/webTxTable'
import type { Category } from '@/types'

/**
 * The bar the filters give way to while rows are selected: how many, and
 * what to do with them all.
 */
interface BulkBarProps {
  rows: Row[]
  categories: Category[]
  onClear: () => void
  onRefile: (c: Category) => void
  onDelete: () => void
}

export function TxBulkBar({ rows, categories, onClear, onRefile, onDelete }: BulkBarProps) {
  const refilable = rows.filter(canRecategorize)
  const types = [...new Set(refilable.map(t => (t.type === 'inflow' ? 'inflow' : 'expense')))]
  const options =
    types.length === 1
      ? categories
          .filter(c => c.type === types[0])
          .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name))
      : []
  const { spent, earned } = totalsOf(rows.flatMap(r => (isLoanPayment(r) ? [unfoldLoanPayment(r)] : [r])))
  return (
    <div className="d-toolbar bg-[var(--d-selected)]" style={{ borderTopLeftRadius: 24, borderTopRightRadius: 24 }}>
      <Btn size="sm" variant="ghost" icon={<IX size={14} />} label="Clear selection" onClick={onClear} />
      <span className="text-13 font-semibold text-[var(--d-text)]">{rows.length} selected</span>
      <span className="text-12 d-cell-muted d-num">
        {spent ? <span className="d-neg">−{fmt(spent)}</span> : null}
        {spent && earned ? ' · ' : ''}
        {earned ? <span className="d-pos">+{fmt(earned)}</span> : null}
      </span>
      <div className="flex-1" />
      <TagMenu
        rows={rows}
        align="end"
        trigger={
          <Btn
            size="sm"
            icon={<IHash size={14} />}
            iconRight={<IChevronDown size={13} />}
            disabled={!rows.some(canTag)}
            title={rows.some(canTag) ? undefined : 'Transfers have no tags'}
          >
            Tag
          </Btn>
        }
      />
      <Popover
        role="menu"
        label="File under"
        align="end"
        width={240}
        trigger={
          <Btn
            size="sm"
            icon={<IGrid size={14} />}
            iconRight={<IChevronDown size={13} />}
            disabled={!options.length}
            title={
              !refilable.length
                ? "These can't change category"
                : types.length > 1
                  ? 'Pick expenses or income, not both'
                  : undefined
            }
          >
            Change category
          </Btn>
        }
      >
        <div className="max-h-[320px] overflow-y-auto">
          <MenuLabel>File {refilable.length} under</MenuLabel>
          {options.map(c => (
            <MenuItem key={c.id} icon={<CategoryTile cat={c} size="sm" />} onSelect={() => onRefile(c)}>
              {c.name}
            </MenuItem>
          ))}
        </div>
      </Popover>
      <Btn size="sm" variant="danger" icon={<ITrash size={14} />} onClick={onDelete}>
        Delete
      </Btn>
    </div>
  )
}
