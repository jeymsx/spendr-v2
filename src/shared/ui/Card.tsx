import { cx } from './cx'

/**
 * The app's surface.
 *
 * ── The paint is already shared; the shape was not ──
 *
 * `.card` in index.css owns the fill, the hairline and the shadow, in both
 * themes, and has for a long time - that part never drifted. What drifted was
 * everything around it: twelve call sites spelled out `card rounded-2xl
 * overflow-hidden`, `card rounded-3xl`, `card px-4 py-3 rounded-2xl`,
 * `card block rounded-2xl px-4 py-4 active:scale-[0.99] transition-transform
 * duration-100` and so on, with the radius, the padding and the press
 * feedback re-decided each time.
 *
 * So this owns the shape. `rounded-2xl` is the default because 171 of the
 * 264 radii in the app are already 2xl; 3xl is for a hero surface that leads
 * a page.
 *
 * ── `recessed` is a different surface, not a variant of this one ──
 *
 * A detail's or a form's group of fields sits INSIDE a sheet that is already
 * a raised surface (a plain list goes straight on it: ui/SheetList).
 * Raised-on-raised has no edge you can see, so those groups use a recessed
 * fill instead - slightly darker than the page in light mode,
 * slightly lighter in dark. TxDetailSheet had it as a local `DetailGroup`;
 * it belongs here next to the surface it contrasts with.
 *
 * ── interactive ──
 *
 * A card you can press answers the press. Same 2% shrink Button uses, for
 * the same reason: a surface that does nothing when touched reads as broken
 * before it reads as disabled.
 */

const RADIUS = {
  xl: 'rounded-xl',
  '2xl': 'rounded-2xl',
  '3xl': 'rounded-3xl',
}

const PAD = {
  none: '',
  sm: 'px-4 py-3',
  md: 'px-4 py-4',
}

const SURFACE = {
  /** Raised: the page's own cards. Paint comes from .card in index.css. */
  raised: 'card',
  /** Recessed: a group inside an already-raised surface. */
  recessed: 'bg-slate-50 border border-slate-100 dark:bg-white/[0.03] dark:border-white/[0.06]',
  /**
   * List: a settings-style list of rows sitting on the page (Categories,
   * Budget limits, Templates). Flatter than `raised`: a hairline and the
   * faintest lift, so a long list does not read as a stack of cards. Was
   * the same five class strings typed out in each of those screens.
   */
  list: 'bg-white border border-slate-100 shadow-[0_1px_4px_rgba(0,0,0,0.05)] dark:bg-white/[0.04] dark:border-white/[0.07] dark:shadow-none',
}

export type CardSurface = keyof typeof SURFACE
export type CardRadius = keyof typeof RADIUS
export type CardPadding = keyof typeof PAD

interface CardOwnProps<T extends React.ElementType> {
  as?: T
  surface?: CardSurface
  radius?: CardRadius
  padding?: CardPadding
  clip?: boolean
  interactive?: boolean
  className?: string
  children?: React.ReactNode
}

/**
 * Card's own props, plus whatever the element it renders as accepts.
 *
 * The element's props are taken one element at a time, so a tile that is a
 * `div` in a preview and a `button` otherwise (`as={preview ? 'div' :
 * 'button'}`) may still pass a button's `type`. A plain Omit over the union
 * would keep only the props both elements share.
 */
export type CardProps<T extends React.ElementType = 'div'> = CardOwnProps<T> &
  (T extends React.ElementType ? Omit<React.ComponentPropsWithoutRef<T>, keyof CardOwnProps<T>> : never)

export default function Card<T extends React.ElementType = 'div'>({
  /** `div` by default; `button`, `label` or a router Link when it acts. */
  as: Tag = 'div' as T,
  surface = 'raised',
  radius = '2xl',
  padding = 'none',
  /** Clips children to the radius - wanted whenever the card holds rows. */
  clip = false,
  /** Answers a press with the same 2% shrink a Button does. */
  interactive = false,
  className = '',
  children,
  ...rest
}: CardProps<T>) {
  const El: React.ElementType = Tag
  return (
    <El
      className={cx(
        SURFACE[surface] ?? SURFACE.raised,
        RADIUS[radius] ?? RADIUS['2xl'],
        PAD[padding] ?? PAD.none,
        clip && 'overflow-hidden',
        // The shared press in index.css - the same one Button uses.
        interactive && 'press',
        Tag === 'button' && 'w-full text-left',
        className,
      )}
      {...rest}
    >
      {children}
    </El>
  )
}
