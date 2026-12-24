import { Fragment } from 'react'

import { cx, has } from './cx'
import Divider from './Divider'
import RowChevron from './RowChevron'
import RowWords from './RowWords'
import Spinner from './Spinner'

import type { RowWordsProps } from './RowWords'

/**
 * One row of a list: what it is, a second line about it, and its figure.
 *
 * ── Why it is here ──
 *
 * There were 35 of these by hand, and no two features agreed: names at 13, 14
 * or 15px, the line under them at 10, 11, 12 or 13, rows of the same shape at
 * 60, 64, 67, 68, 70, 72 and 82px. Nobody chose any of it. On Home, where three
 * lists sit under each other, the rows could be seen not to match.
 *
 * ── Two heights ──
 *
 * 64px with a tile or a second line, 48px for one line of words. They are
 * minimums: words allowed to wrap (`subLines`, `titleLines`) make a row
 * taller, and nothing makes one shorter. Every name starts at the same place
 * whatever its tile's size, 68px in, and the hairline under it starts there
 * too.
 *
 * ── When it does not fit ──
 *
 * The figure is never cut. A long one shortens the name beside it and not the
 * line under that, because each line shares out its own width. A name made of
 * nothing still holds its line, so the row does not collapse.
 *
 * ── What it can be ──
 *
 *   onClick          a button, that dims under a thumb and tints under a mouse
 *   as={Link} to=    a link, for a row that is a place
 *   neither          words, that answer nothing
 *   action           a button of its own at the end; the rest of the row still
 *                    opens the thing, and pressing one does not press the other
 *   onTile           the tile is a button of its own, at the front
 *   right            a switch's picture, a select: whatever sits at the end
 *   picked           one of several: true or false, and the tick's room is kept
 *                    either way, so choosing moves nothing
 *   busy, disabled, dim   working, cannot be used, over and done
 *
 * A bare icon, rather than a tile, goes in `icon`: one line, 48px, the words
 * where an <ActionList>'s are.
 */

const PRESSED = 'press press-fade active:bg-slate-50 dark:active:bg-white/[0.04]'
/* Inside the row's edge, since the card it is in clips what goes past it. */
const FOCUS = 'outline-none focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary'

/** The words, and their tones, are RowWords'. */
export interface ListRowProps extends Omit<React.HTMLAttributes<HTMLElement>, 'title'>, Omit<RowWordsProps, 'top'> {
  /** What leads it, up to 40px: a CategoryTile, a logo, a flag. */
  tile?: React.ReactNode
  /** Makes the tile its own button; `tileLabel` says what it does. */
  onTile?: () => void
  tileLabel?: string
  /** A bare icon instead of a tile. */
  icon?: React.ReactNode
  /** It opens something: a chevron at the end. */
  opens?: boolean
  picked?: boolean
  right?: React.ReactNode
  action?: React.ReactNode
  /** Several lines of words: the tile stays by the first. */
  align?: 'center' | 'top'
  dim?: boolean
  disabled?: boolean
  busy?: boolean
  /** A hairline under it. Give it to all but the last. */
  line?: boolean
  as?: React.ElementType
  /** What `as={Link}` needs. */
  to?: string
  /** Layout only: a margin, a drag's hold class. */
  className?: string
}

export default function ListRow({
  title,
  cut = 'end',
  titleLines = 1,
  tag,
  sub,
  subLines = 1,
  value,
  valueTone = 'plain',
  note,
  tile,
  onTile,
  tileLabel,
  icon,
  tone = 'plain',
  opens = false,
  picked,
  right,
  action,
  align = 'center',
  dim = false,
  disabled = false,
  busy = false,
  line = false,
  as,
  className = '',
  onClick,
  ...rest
}: ListRowProps) {
  const second = has(sub) || has(note)
  const top = align === 'top'
  const Main: React.ElementType = as ?? (onClick ? 'button' : 'div')
  const role = picked === undefined ? undefined : (rest.role ?? 'button')

  const lead = has(tile) && (
    <span className={cx('shrink-0 min-w-10 flex', top ? 'items-start' : 'items-center')}>{tile}</span>
  )
  const body = (
    <>
      {!onTile && lead}
      {has(icon) && (
        <span
          className={cx(
            'shrink-0 min-w-5 flex justify-center',
            tone === 'plain' && 'text-slate-500 dark:text-slate-400',
          )}
        >
          {icon}
        </span>
      )}
      {/* Two lines beside a 40px tile are 2px short of it at each end. */}
      <span className={cx('flex-1 min-w-0', top && has(tile) && (second ? 'pt-0.5' : 'self-center'))}>
        <RowWords {...{ title, cut, titleLines, tag, sub, subLines, value, valueTone, note, tone, top }} />
      </span>
      {has(right) && <span className="shrink-0 flex items-center text-slate-400 dark:text-slate-500">{right}</span>}
      {picked !== undefined && <Tick on={picked} />}
      {busy ? <Spinner tone="current" className="shrink-0 text-slate-400" /> : opens && <RowChevron />}
    </>
  )

  const box = cx(
    'min-w-0 flex gap-3 py-3 text-left',
    top ? 'items-start' : 'items-center',
    second || has(tile) ? 'min-h-16' : 'min-h-12',
    // Its own class: `dim` and `disabled` together must not fight over one property.
    disabled ? 'opacity-40' : dim && 'opacity-50',
    picked && 'bg-primary/[0.08] dark:bg-primary/[0.15]',
    Main !== 'div' && FOCUS,
  )
  const press = {
    ...(Main === 'div' ? {} : { onClick, 'aria-busy': busy || undefined }),
    ...(Main === 'button' ? { type: 'button' as const, disabled: disabled || busy } : {}),
    ...(role === 'button' ? { 'aria-pressed': picked } : role ? { 'aria-checked': picked } : {}),
  }
  const split = has(action) || onTile

  return (
    <Fragment>
      {split ? (
        /* Pressing the row's own part tints all of it, tile and button
           included (.row-press in index.css): a tint that stopped short of
           either was a highlight with a bite out of it. */
        <div className={cx('row-press w-full flex items-stretch', className)}>
          {onTile && (
            <button
              type="button"
              onClick={onTile}
              aria-label={tileLabel}
              className="press shrink-0 flex items-center pl-4 py-3 rounded-2xl [--press-scale:0.92]"
            >
              {lead}
            </button>
          )}
          <Main
            {...press}
            {...rest}
            className={cx(
              'flex-1',
              Main !== 'div' && 'row-main press press-fade',
              onTile ? 'pl-3' : 'pl-4',
              !has(action) && 'pr-4',
              box,
            )}
          >
            {body}
          </Main>
          {has(action) && <span className="shrink-0 flex items-center pl-3 pr-4">{action}</span>}
        </div>
      ) : (
        <Main {...press} {...rest} className={cx('w-full px-4', Main !== 'div' && PRESSED, box, className)}>
          {body}
        </Main>
      )}
      {line && <Divider inset={has(tile) ? 'glyph' : has(icon) ? 'icon' : 'row'} />}
    </Fragment>
  )
}

/** The mark on the one chosen. Its room is there either way. */
function Tick({ on }: { on: boolean }) {
  return (
    <svg
      className={cx('shrink-0 text-primary transition-opacity duration-quick', !on && 'opacity-0')}
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <polyline points="20 6 9 17 4 12" />
    </svg>
  )
}
