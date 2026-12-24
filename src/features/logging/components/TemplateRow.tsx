import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconTransferUI, IconTrash } from '@/shared/components/Icons'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import { ACCENT } from '@/shared/lib/tones'
import ListRow from '@/shared/ui/ListRow'
import Menu, { MenuItem } from '@/shared/ui/Menu'

import type { GlyphCat } from '@/features/categories/components/CategoryGlyph'
import type { HeldMenu, HoldMenuBind } from '@/shared/hooks/useHoldMenu'
import type { RowValueTone } from '@/shared/ui/RowWords'
import type { Template } from '@/types'

const TYPE_TONE: Record<string, RowValueTone> = { expense: 'out', inflow: 'in', transfer: 'accent' }

export interface TemplateRowProps<T extends Template> {
  tpl: T
  /** Its category's row, for the glyph; none for a transfer. */
  cat: GlyphCat | undefined
  onPick: (tpl: T) => void
  bind: HoldMenuBind<T>
  /** Opens something, rather than being the thing chosen. */
  chevron?: boolean
}

/** One template, in Settings and in the log's picker. */
export default function TemplateRow<T extends Template>({ tpl, cat, onPick, bind, chevron }: TemplateRowProps<T>) {
  const { className, ...hold } = bind(tpl)
  return (
    <ListRow
      onClick={() => onPick(tpl)}
      {...hold}
      className={className}
      tile={
        tpl.type === 'transfer' ? (
          <CategoryTile color={ACCENT}>
            <IconTransferUI size={18} />
          </CategoryTile>
        ) : (
          <CategoryTile cat={cat} emoji="⚡" />
        )
      }
      title={tpl.name}
      sub={tpl.type === 'transfer' ? `${tpl.fromAccount} to ${tpl.toAccount}` : tpl.account}
      value={fmt(tpl.amount, currencyOfAccountName(tpl.account ?? tpl.fromAccount))}
      valueTone={TYPE_TONE[tpl.type] ?? 'out'}
      opens={chevron}
    />
  )
}

export interface TemplateMenuProps<T extends Template> {
  open: HeldMenu<T> | null
  onClose: () => void
  onDelete: (tpl: T) => void
}

/** What holding a template offers. Deleting is in its form too. */
export function TemplateMenu<T extends Template>({ open, onClose, onDelete }: TemplateMenuProps<T>) {
  return (
    <Menu at={open?.at ?? null} align={open?.align} onClose={onClose} label={open ? open.item.name : ''}>
      <MenuItem icon={<IconTrash size={18} />} danger onSelect={() => open && onDelete(open.item)}>
        Delete template
      </MenuItem>
    </Menu>
  )
}
