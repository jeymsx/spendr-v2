import { cx, has } from './cx'
import MiddleTruncate from './MiddleTruncate'

/**
 * A row's words: what it is and its figure, and a second line under both.
 *
 * <ListRow> is this with a tile, a press and a place for a button. It is its
 * own part for the rows that are not a ListRow's to be: the head of a folding
 * card, which its Collapsible already presses. Theirs were typed by hand at
 * 13 and 11px beside lists at 14 and 12.
 *
 * Two lines at both ends share their lines, and a long name or a long second
 * line has the whole width that is left on its own. When one end has fewer
 * lines than the other, it sits in the middle of the row: a figure pinned to
 * the first line, with nothing under it, reads as off its centre, next to a
 * chevron or a button that is on it.
 */

const VALUE = {
  plain: 'text-slate-800 dark:text-white',
  /** Money in. */
  in: 'text-emerald-600 dark:text-emerald-400',
  /** Money out, or owed. */
  out: 'text-red-500 dark:text-red-400',
  /** Over what it should be, but nothing is owed. */
  warn: 'text-amber-600 dark:text-amber-400',
  accent: 'text-primary',
  quiet: 'text-slate-500 dark:text-slate-400',
}

const TITLE = {
  plain: 'text-slate-800 dark:text-white',
  /** The way to make another one: "New folder". */
  accent: 'text-primary',
  danger: 'text-red-600 dark:text-red-400',
  /** Not real yet, or put away: a bill to come, one that is paused. */
  quiet: 'text-slate-600 dark:text-slate-300',
}

export type RowValueTone = keyof typeof VALUE
export type RowTone = keyof typeof TITLE

export interface RowWordsProps {
  title: React.ReactNode
  /** Cut a long name in its middle, for names that differ at their end. */
  cut?: 'end' | 'middle'
  /** `all` lets the name wrap: a question, a headline. */
  titleLines?: 1 | 'all'
  /** A Tag beside the name. */
  tag?: React.ReactNode
  sub?: React.ReactNode
  subLines?: 1 | 2 | 'all'
  value?: React.ReactNode
  valueTone?: RowValueTone
  /** Under the figure: when, how often, what share. */
  note?: React.ReactNode
  tone?: RowTone
  /** Words that run on for lines: the figure stays by the first of them. */
  top?: boolean
}

export default function RowWords({
  title,
  cut = 'end',
  titleLines = 1,
  tag,
  sub,
  subLines = 1,
  value,
  valueTone = 'plain',
  note,
  tone = 'plain',
  top = false,
}: RowWordsProps) {
  const name = (
    <span className={cx('min-w-0 flex items-center gap-2', TITLE[tone])}>
      {cut === 'middle' && typeof title === 'string' ? (
        <MiddleTruncate text={title} className="min-w-0" />
      ) : (
        <span className={cx('min-w-0', titleLines === 1 ? 'truncate' : 'break-words')}>{title}</span>
      )}
      {tag}
    </span>
  )
  const figure = has(value) && <span className={cx('shrink-0 tabular-nums', VALUE[valueTone])}>{value}</span>
  const first = 'min-h-5 text-14 leading-5 font-semibold'
  const second = 'text-12 leading-4 text-slate-500 dark:text-slate-400'

  const line = has(sub) && (
    <span
      className={cx('block min-w-0', subLines === 1 ? 'truncate' : 'break-words', subLines === 2 && 'line-clamp-2')}
    >
      {sub}
    </span>
  )
  const under = has(note) && <span className="shrink-0 tabular-nums">{note}</span>

  const pair = has(value) && has(note)
  if (!top && (has(value) || has(note)) && pair !== has(sub))
    return (
      <span className="flex items-center justify-between gap-3">
        <span className="flex-1 min-w-0">
          <span className={cx('flex', first)}>{name}</span>
          {line && <span className={cx('block mt-0.5', second)}>{line}</span>}
        </span>
        <span className="shrink-0 flex flex-col items-end">
          {figure && <span className={cx('flex items-center', first)}>{figure}</span>}
          {under && <span className={cx(figure && 'mt-0.5', second)}>{under}</span>}
        </span>
      </span>
    )

  return (
    <>
      <span className={cx('flex items-baseline justify-between gap-3', first)}>
        {name}
        {figure}
      </span>
      {has(sub) && (
        <span className={cx('mt-0.5 flex items-baseline justify-between gap-x-3', second)}>
          {line}
          {under}
        </span>
      )}
    </>
  )
}
