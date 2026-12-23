/**
 * Categories: the row, the presets, the editor, and the page.
 */
import { useState } from 'react'

import db from '@/db/db'
import { isBudgeted } from '@/features/budget/lib/budgetLevels'
import { EXPENSE_PRESETS, INFLOW_PRESETS } from '@/features/categories/lib/phCategories'
import { IconTick } from '@/shared/components/Icons'
import { fmt } from '@/shared/lib/money/money'
import { useToast } from '@/shared/providers/ToastContext'
import RowChevron from '@/shared/ui/RowChevron'
import Sheet from '@/shared/ui/Sheet'
import Spinner from '@/shared/ui/Spinner'

import CategoryGlyph from './CategoryGlyph'
import CategoryTile from './CategoryTile'

export { CategoriesPage } from './CategoryManager'
export { CategoryFormSheet } from './CategoryForm'
import type { HoldMenuBind } from '@/shared/hooks/useHoldMenu'
import type { Category } from '@/types'

// ── Category row ───────────────────────────────────────────────────────────────

export interface CategoryRowProps {
  cat: Category
  onTap: (cat: Category) => void
  bind: HoldMenuBind<Category>
}

export function CategoryRow({ cat, onTap, bind }: CategoryRowProps) {
  const { className, ...hold } = bind(cat)
  return (
    <button
      type="button"
      onClick={() => onTap(cat)}
      {...hold}
      className={`w-full flex items-center gap-3 pl-2 pr-4 py-3 text-left press press-fade
        active:bg-slate-50 dark:active:bg-white/[0.04] ${className}`}
    >
      {/* The mapped icon, not the stored emoji. This list is for scanning,
          and every other list in the app shows the icon; the emoji is still
          what you EDIT, in the form sheet, which is where it belongs. */}
      <CategoryTile cat={cat} emoji="🏷️" />
      <span className="block flex-1 min-w-0">
        <span className="block text-sm font-semibold text-slate-800 dark:text-white truncate">{cat.name}</span>
        {/* Not for an inflow category: the form once offered it a limit, and the stray number would read as one. */}
        {isBudgeted(cat) && (
          <span className="block text-12 text-slate-500 dark:text-slate-400 mt-0.5 tabular-nums">
            {fmt(cat.budget)} / mo
          </span>
        )}
      </span>
      <RowChevron />
    </button>
  )
}

// ── Category presets sheet ─────────────────────────────────────────────────────

export interface CategoryPresetsSheetProps {
  open: boolean
  onClose: () => void
  activeTab: string
  existingCategories: Category[] | null | undefined
}

export function CategoryPresetsSheet({ open, onClose, activeTab, existingCategories }: CategoryPresetsSheetProps) {
  const { showToast } = useToast()
  /* No `closing` flag, no scroll lock and no local close(): Sheet owns the
     overlay, the panel, the grab handle, the scroll lock, Escape, the focus
     trap and the exit animation, and `open` is the only thing that decides
     any of it. */
  const [adding, setAdding] = useState<string | null>(null)

  const presets = activeTab === 'expense' ? EXPENSE_PRESETS : INFLOW_PRESETS
  const existingNames = new Set((existingCategories ?? []).filter(c => c.type === activeTab).map(c => c.name))

  async function addPreset(preset: (typeof presets)[number]) {
    if (existingNames.has(preset.name)) return
    setAdding(preset.name)
    try {
      await db.categories.add({ ...preset, budget: 0 })
    } catch (e) {
      console.error('[CategoryPresets] add failed:', e)
      showToast('Could not add that category. Try again.', 'error')
    } finally {
      setAdding(null)
    }
  }

  return (
    /* z 120, because this opens from the category manager at 100 and has to
       sit above it, and the same 45% scrim it drew by hand. Sheet's default
       `bg-panel` surface is exactly the one it already had, so no
       `surface` here.

       75vh through `maxHeight` rather than a max-h utility or a style
       object: that prop is what sets --sheet-max, and it docks the panel the
       way this one was docked. The subtitle moves into the body, since
       Sheet's title slot holds text only. */
    <Sheet
      open={open}
      onClose={onClose}
      z={120}
      maxHeight="75vh"
      title="Browse presets"
      titleAction={
        <button onClick={onClose} className="text-xs font-medium text-slate-500 dark:text-slate-400 active:opacity-60">
          Done
        </button>
      }
    >
      <div className="pt-0.5">
        <div className="flex flex-wrap gap-2 pt-2">
          {presets.map(preset => {
            const exists = existingNames.has(preset.name)
            const isAdding = adding === preset.name
            return (
              <button
                key={preset.name}
                onClick={() => !exists && !isAdding && addPreset(preset)}
                disabled={exists || !!adding}
                className={[
                  'flex items-center gap-1.5 px-3 py-1.5 rounded-xl border text-sm font-medium',
                  'transition-[color,background-color,border-color,opacity,box-shadow,scale] duration-instant',
                  exists
                    ? 'bg-emerald-50 dark:bg-emerald-500/10 border-emerald-200 dark:border-emerald-500/30 text-emerald-600 dark:text-emerald-400 cursor-default'
                    : 'bg-white dark:bg-white/[0.04] border-slate-200 dark:border-white/[0.08] text-slate-600 dark:text-slate-400 press press-chip',
                ].join(' ')}
              >
                <CategoryGlyph cat={preset} size={15} color={!exists} />
                {preset.name}
                {exists && (
                  <span className="ml-0.5">
                    <IconTick size={11} />
                  </span>
                )}
                {isAdding && <Spinner size={12} tone="current" className="ml-0.5" />}
              </button>
            )
          })}
        </div>
        <div className="h-8" />
      </div>
    </Sheet>
  )
}
