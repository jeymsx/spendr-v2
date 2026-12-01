import Card from '../../components/ui/Card'
import Divider from '../../components/ui/Divider'
import SectionHeading from '../../components/ui/SectionHeading'
import { cx } from '../../components/ui/cx'
import { useCssVar } from './useCssVar'

/*
 * The pieces every design-system page is built from, and the only ones it
 * may use: a page that frames an example by hand drifts, which is the very
 * thing the design system is here to stop.
 *
 *   DsSection   a heading, then its blocks one gap apart. Blocks never carry
 *               their own outer margin; the section owns the spacing.
 *   Specimen    any live example: a card with 16px padding and a caption.
 *   TokenList   name and value rows in one card.
 *   Rules       a rule and its reason, rows in one card.
 *   Unsettled   where the code still disagrees.
 *
 * dev/qa/design-system.mjs fails if any text sits closer than 10px to the
 * edge of the box that holds it, in either layout.
 */

/**
 * A titled block of a page.
 * @param {{title: string, note?: string, children: import('react').ReactNode}} props
 */
export function DsSection({ title, note, children }) {
  return (
    <section className="mb-8">
      <SectionHeading subtitle={note ?? null}>{title}</SectionHeading>
      <div className="mx-5 flex flex-col gap-3">{children}</div>
    </section>
  )
}

/**
 * A live example: the real component, on a card, with what it is above it.
 * `className` lays out the examples inside; the frame is always the same.
 * @param {{label: string, note?: string, children: import('react').ReactNode, className?: string}} props
 */
export function Specimen({ label, note, children, className = '' }) {
  return (
    <Card padding="md">
      <p className="text-12 font-semibold text-slate-500 dark:text-slate-400">{label}</p>
      {note && <p className="text-12 text-slate-400 dark:text-slate-500 mt-0.5">{note}</p>}
      <div className={cx('mt-3', className || 'flex flex-wrap items-center gap-3')}>{children}</div>
    </Card>
  )
}

/**
 * Rows of name and value in one card.
 * @param {{rows: Array<{name: string, value: import('react').ReactNode, lead?: import('react').ReactNode, note?: string}>}} props
 */
export function TokenList({ rows }) {
  return (
    <Card clip>
      {rows.map((r, i) => (
        // Names repeat on purpose ("Yes", "No" in Words), so the position is part of the key.
        <div key={`${i}-${r.name}`}>
          {i > 0 && <Divider inset="row" />}
          <div className="flex items-center gap-3 px-4 py-3">
            {r.lead}
            <div className="flex-1 min-w-0">
              <p className="text-13 font-semibold text-slate-800 dark:text-white truncate">{r.name}</p>
              {r.note && <p className="text-12 text-slate-400 dark:text-slate-500 mt-0.5">{r.note}</p>}
            </div>
            <div className="shrink-0 text-12 font-mono text-slate-500 dark:text-slate-400 text-right max-w-[55%] break-all">{r.value}</div>
          </div>
        </div>
      ))}
    </Card>
  )
}

/**
 * A custom property's live value, read from the stylesheet.
 * @param {{name: string}} props
 */
export function LiveVar({ name }) {
  const value = useCssVar(name)
  return <span title={name}>{value || 'not set'}</span>
}

/**
 * A colour chip.
 * @param {{color: string, ring?: boolean}} props
 */
export function Chip({ color, ring = false }) {
  return (
    <span
      aria-hidden="true"
      className={cx('w-8 h-8 rounded-xl shrink-0', ring && 'border border-slate-200 dark:border-white/10')}
      style={{ background: color }}
    />
  )
}

/**
 * Rules, each with the reason it exists. A rule without its why gets argued
 * away the first time it is inconvenient.
 * @param {{items: Array<{rule: string, why?: string}>}} props
 */
export function Rules({ items }) {
  return (
    <Card clip>
      {items.map((it, i) => (
        <div key={it.rule}>
          {i > 0 && <Divider inset="row" />}
          <div className="px-4 py-3">
            <p className="text-14 font-semibold text-slate-800 dark:text-white">{it.rule}</p>
            {it.why && <p className="text-13 text-slate-500 dark:text-slate-400 mt-0.5">{it.why}</p>}
          </div>
        </div>
      ))}
    </Card>
  )
}

/**
 * Where the app still does it more than one way. Shown on the page it
 * concerns, so the docs are honest about the code rather than describing a
 * system that does not exist yet.
 * @param {{items: string[]}} props
 */
export function Unsettled({ items }) {
  return (
    <div className="rounded-2xl px-4 py-3 bg-amber-50 border border-amber-100 dark:bg-amber-500/[0.08] dark:border-amber-500/20">
      <p className="text-12 font-semibold text-amber-700 dark:text-amber-300">Not settled yet</p>
      <ul className="mt-1.5 flex flex-col gap-1.5">
        {items.map(t => (
          <li key={t} className="text-13 text-amber-900/80 dark:text-amber-100/80">{t}</li>
        ))}
      </ul>
    </div>
  )
}

/**
 * Prose, in the app's body size.
 * @param {{children: import('react').ReactNode}} props
 */
export function Lead({ children }) {
  return <p className="mx-5 mb-6 text-14 text-slate-600 dark:text-slate-300">{children}</p>
}
