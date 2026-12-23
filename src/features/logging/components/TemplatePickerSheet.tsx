import db from '@/db/db'
import { useDeleteTemplate } from '@/features/logging/hooks/useDeleteTemplate'
import { useHoldMenu } from '@/shared/hooks/useHoldMenu'
import { useLiveQuery } from '@/shared/hooks/useLiveQuery'
import EmptyState from '@/shared/ui/EmptyState'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'

import TemplateRow, { TemplateMenu } from './TemplateRow'

import type { GlyphCat } from '@/features/categories/components/CategoryGlyph'
import type { Template } from '@/types'

/** A template with its whole category attached, for the glyph. */
export type PickedTemplate = Template & { category_: GlyphCat }

export interface TemplatePickerSheetProps {
  open: boolean
  onClose: () => void
  /** Only templates of this type; all of them when absent. */
  type?: string
  onSelect: (tpl: PickedTemplate) => void
}

export default function TemplatePickerSheet({ open, onClose, type, onSelect }: TemplatePickerSheetProps) {
  const remove = useDeleteTemplate()
  const menu = useHoldMenu<PickedTemplate>()

  const rawTemplates = useLiveQuery(() => db.templates.toArray(), [])
  const categories = useLiveQuery(() => db.categories.toArray(), [], [])

  const templates = (rawTemplates ?? [])
    .filter(t => !type || t.type === type)
    .map(t => {
      const cat = (categories ?? []).find(c => c.name === t.category)
      // The whole category, not just its emoji: CategoryGlyph reads the
      // name first and falls back to the emoji, and it needs both.
      return { ...t, category_: cat ?? { name: t.category, icon: '⚡' } }
    })
    .sort((a, b) => (a.name ?? '').localeCompare(b.name ?? ''))

  return (
    /* 80vh, because a template list is long and browsing it is the task. The
       "Close" text button in the old header is gone: the scrim, Escape and
       the handle all close a sheet, and Sheet provides all three. */
    <Sheet open={open} onClose={onClose} z={130} maxHeight="80dvh" title="Templates">
      <div className="-mx-5">
        {rawTemplates === undefined ? null : templates.length === 0 ? (
          <EmptyState art="template" title="No templates yet" body="Save a transaction as a template to use it here." />
        ) : (
          <SheetList className="mx-1">
            {templates.map(tpl => (
              <TemplateRow
                key={tpl.id}
                tpl={tpl}
                cat={tpl.category_}
                bind={menu.bind}
                /* Close, then hand over - the 260ms clears Sheet's 240ms
                   exit, so the confirmation does not cross this panel on its
                   way up. */
                onPick={t => {
                  onClose()
                  setTimeout(() => onSelect(t), 260)
                }}
              />
            ))}
          </SheetList>
        )}
      </div>
      <TemplateMenu open={menu.open} onClose={menu.close} onDelete={remove} />
    </Sheet>
  )
}
