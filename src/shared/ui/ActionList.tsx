import { Fragment } from 'react'

import Card from './Card'
import { cx } from './cx'
import Divider from './Divider'

export interface PageAction {
  label: string
  icon: React.ReactNode
  onSelect: () => void
  danger?: boolean
  disabled?: boolean
}

export interface ActionListProps {
  actions: PageAction[]
  /** What the reversible one does, when its name does not say. */
  note?: React.ReactNode
  className?: string
}

/**
 * The end of a page about one thing: putting it away, and deleting it.
 *
 * Four pages each had their own idea of this. A goal had two wide buttons, a
 * bill one red slab, a person a line of grey words, and none of the reds
 * matched. They are rows in a card now, like everything else on the page:
 * the reversible one first, the delete last and in red, and neither louder
 * than what the page is for. In a form the delete goes in the title instead.
 */
export default function ActionList({ actions, note, className }: ActionListProps) {
  return (
    <div className={className}>
      <Card padding="none" className="overflow-hidden">
        {actions.map((a, i) => (
          <Fragment key={a.label}>
            {i > 0 && <Divider inset="row" />}
            <button
              type="button"
              onClick={a.onSelect}
              disabled={a.disabled}
              className={cx(
                'row-press w-full min-h-12 px-4 flex items-center gap-3 text-left text-14 font-medium',
                'active:bg-slate-50 dark:active:bg-white/[0.04] disabled:opacity-40',
                a.danger ? 'text-red-600 dark:text-red-400' : 'text-slate-800 dark:text-slate-100',
              )}
            >
              <span className={cx('shrink-0', !a.danger && 'text-slate-500 dark:text-slate-400')}>{a.icon}</span>
              {a.label}
            </button>
          </Fragment>
        ))}
      </Card>
      {note && <p className="mt-2.5 px-4 text-12 text-slate-500 dark:text-slate-400">{note}</p>}
    </div>
  )
}
