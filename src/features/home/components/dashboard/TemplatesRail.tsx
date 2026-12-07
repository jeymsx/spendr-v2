import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { shortAmount } from '@/features/home/components/Shared'
import { IconTransferUI } from '@/shared/components/Icons'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import Rail from '@/shared/ui/Rail'

import type { Category, Template } from '@/types'

export interface TemplatesRailProps {
  templates: Template[] | undefined
  categories: Category[] | undefined
  onPick: (tpl: Template) => void
}

/** Home's quick templates: a chip each, opening the confirm sheet. */
export default function TemplatesRail({ templates, categories, onPick }: TemplatesRailProps) {
  return (
    <>
      {/* ── Quick templates ─────────────────────────────────────────────────── */}
      {(templates ?? []).length > 0 && (
        <section className="mt-3">
          {/* Room inside the rail for the chips' shadow, handed back by the
              negative margins so nothing moves. A scroller clips everything
              it paints at its padding edge - overflow-x forces overflow-y too
              - and with no room above and 4px below, the dark theme's 16px
              shadow was cut off in a hard line under every chip. */}
          <Rail className="gap-2 px-5 pt-3 -mt-3 pb-5 -mb-4">
            {(templates ?? [])
              .slice()
              .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))
              .map(tpl => {
                const cat = (categories ?? []).find(c => c.name === tpl.category)
                const icon =
                  tpl.type === 'transfer' ? (
                    <IconTransferUI size={15} />
                  ) : (
                    <CategoryGlyph cat={cat} size={15} emoji="⚡" />
                  )
                // In the template's own currency, as TemplateConfirmSheet writes it.
                const compact = shortAmount(tpl.amount ?? 0, currencyOfAccountName(tpl.account ?? tpl.fromAccount))
                return (
                  <button
                    key={tpl.id}
                    onClick={() => onPick(tpl)}
                    className="card shrink-0 flex items-center gap-1.5 px-3 py-2 rounded-2xl
                      press"
                  >
                    <span className="leading-none">{icon}</span>
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">{tpl.name}</span>
                    <span className="text-11 text-slate-400 dark:text-slate-500 tabular-nums">{compact}</span>
                  </button>
                )
              })}
            <div className="shrink-0 w-1" />
          </Rail>
        </section>
      )}
    </>
  )
}
