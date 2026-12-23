export interface DragHandleProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  /** What it moves: "Food". */
  name: string
}

/**
 * The dots at the start of a row that can be put in another order. Spread the
 * sortable's `attributes` and `listeners` on it, and give the list
 * useSortSensors(), which is what makes the arrow keys work from here.
 */
export default function DragHandle({ name, ...rest }: DragHandleProps) {
  return (
    /* design-ok: held and dragged, never pressed. The row lifting is its answer. */
    <button
      type="button"
      {...rest}
      aria-label={`Move ${name}`}
      className="self-stretch flex items-center pl-3 pr-1 text-slate-300 dark:text-slate-600 touch-none shrink-0
        cursor-grab active:cursor-grabbing rounded-xl"
    >
      <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
        <circle cx="9" cy="5" r="1.5" />
        <circle cx="15" cy="5" r="1.5" />
        <circle cx="9" cy="12" r="1.5" />
        <circle cx="15" cy="12" r="1.5" />
        <circle cx="9" cy="19" r="1.5" />
        <circle cx="15" cy="19" r="1.5" />
      </svg>
    </button>
  )
}
