import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { IconTransferUI, IconTrash } from '@/shared/components/Icons'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import Menu, { MenuItem } from '@/shared/ui/Menu'
import RowChevron from '@/shared/ui/RowChevron'

import type { GlyphCat } from '@/features/categories/components/CategoryGlyph'
import type { HeldMenu, HoldMenuBind } from '@/shared/hooks/useHoldMenu'
import type { Template } from '@/types'

const TYPE_LOOK: Record<string, { tile: string; amount: string }> = {
  expense: { tile: 'bg-red-50 dark:bg-red-500/10', amount: 'text-red-500 dark:text-red-400' },
  inflow: { tile: 'bg-emerald-50 dark:bg-emerald-500/10', amount: 'text-emerald-600 dark:text-emerald-400' },
  transfer: { tile: 'bg-blue-50 dark:bg-blue-500/10', amount: 'text-blue-600 dark:text-blue-400' },
}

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
  const look = TYPE_LOOK[tpl.type] ?? TYPE_LOOK.expense
  const { className, ...hold } = bind(tpl)
  return (
    <button
      type="button"
      onClick={() => onPick(tpl)}
      {...hold}
      className={`w-full flex items-center gap-3 px-4 py-3 text-left press press-fade
        active:bg-slate-50 dark:active:bg-white/[0.04] ${className}`}
    >
      <span className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${look.tile}`}>
        {tpl.type === 'transfer' ? <IconTransferUI size={18} /> : <CategoryGlyph cat={cat} size={18} emoji="⚡" />}
      </span>
      <span className="block flex-1 min-w-0">
        <span className="block text-sm font-semibold text-slate-800 dark:text-white truncate">{tpl.name}</span>
        <span className="block text-12 text-slate-500 dark:text-slate-400 mt-0.5 truncate">
          {tpl.type === 'transfer' ? `${tpl.fromAccount} to ${tpl.toAccount}` : (tpl.account ?? '')}
        </span>
      </span>
      <span className={`text-sm font-semibold tabular-nums shrink-0 ${look.amount}`}>
        {fmt(tpl.amount, currencyOfAccountName(tpl.account ?? tpl.fromAccount))}
      </span>
      {chevron && <RowChevron />}
    </button>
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
