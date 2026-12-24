import Card from './Card'
import ListRow from './ListRow'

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
          <ListRow
            key={a.label}
            icon={a.icon}
            title={a.label}
            titleLines="all"
            tone={a.danger ? 'danger' : 'plain'}
            onClick={a.onSelect}
            disabled={a.disabled}
            line={i < actions.length - 1}
          />
        ))}
      </Card>
      {note && <p className="mt-2.5 px-4 text-12 text-slate-500 dark:text-slate-400">{note}</p>}
    </div>
  )
}
