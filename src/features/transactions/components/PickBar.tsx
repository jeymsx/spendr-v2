import { createPortal } from 'react-dom'

import { canTag } from '@/features/tags/lib/tags'
import { canRecategorize } from '@/features/transactions/lib/shared'
import { IconCategories, IconHash, IconTrash } from '@/shared/components/Icons'
import { cx } from '@/shared/ui/cx'

import type { Transaction } from '@/types'

export interface PickBarProps {
  rows: Transaction[]
  onTag: () => void
  onCategory: () => void
  onDelete: () => void
}

/**
 * What can be done to the rows picked, where the tabs are: they come back when
 * the picking ends. Something none of the rows can take is greyed out in its
 * place, not taken away, so the others never move under a thumb.
 */
export default function PickBar({ rows, onTag, onCategory, onDelete }: PickBarProps) {
  const refilable = rows.filter(canRecategorize)
  // One list of categories to choose from, so expenses or income, not both.
  const oneKind = new Set(refilable.map(t => t.type === 'inflow')).size === 1
  const acts = [
    { label: 'Tag', icon: <IconHash size={21} />, onClick: onTag, off: !rows.some(canTag), tone: 'text-primary' },
    { label: 'Category', icon: <IconCategories size={21} />, onClick: onCategory, off: !oneKind, tone: '' },
    {
      label: 'Delete',
      icon: <IconTrash size={21} />,
      onClick: onDelete,
      off: !rows.length,
      tone: 'text-red-600 dark:text-red-400',
    },
  ]
  return createPortal(
    <div
      role="toolbar"
      aria-label="Selected transactions"
      className="pick-bar fixed bottom-0 inset-x-0 z-[55] flex px-2 border-t bg-white/90 border-slate-200/70 dark:bg-navy/90 dark:border-white/[0.06] backdrop-filter backdrop-blur-xl"
      style={{ paddingTop: '8px', paddingBottom: '16px' }}
    >
      {acts.map(a => (
        <button
          key={a.label}
          type="button"
          onClick={a.onClick}
          disabled={a.off}
          className={cx(
            'press press-fade flex-1 h-14 flex flex-col items-center justify-center gap-1.5 text-12 font-semibold disabled:opacity-40',
            a.tone || 'text-slate-700 dark:text-slate-200',
          )}
        >
          {a.icon}
          {a.label}
        </button>
      ))}
    </div>,
    document.body,
  )
}
