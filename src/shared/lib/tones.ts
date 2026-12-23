/**
 * The colours that mean something, named once.
 *
 * A category's colour, a bank's brand and Wrapped's palettes are data: they
 * live in their own lib modules and change with what they describe. These are
 * different. Green for money in, red for money out, amber for a caveat and
 * the grey of a row with no category are decisions, and each one was typed
 * by hand in a dozen components. Money in had drifted into two greens that
 * way (green-500 on five screens, emerald-500 on the rest), so the names live
 * here and `npm run check` flags the hex typed anywhere else in a component.
 *
 * They are plain strings rather than CSS variables because Recharts, react-pdf
 * and the canvas painters need a value they can use as it is. Text uses the
 * Tailwind steps that clear contrast (`text-emerald-700`, `text-red-600` ...);
 * these are for what is drawn: fills, strokes, washes, a figure's colour.
 */

/** A row with no category, and anything that should say nothing: slate-500. */
export const CATEGORY_FALLBACK = '#64748b'

/** Quiet marks that are not data: chart ticks, a dashed baseline, a
 *  swatch with no category on the computer. slate-400. */
export const QUIET = '#94a3b8'

/** Azure, the accent Spendr ships with. The live accent is
 *  `var(--color-primary)`; this is the value before anyone picks one. */
export const DEFAULT_ACCENT = '#2D9DFF'

/**
 * Graphite: the accent with no colour in it. One accent cannot be one grey -
 * near-black shows on white and is lost on black - so what is saved and
 * synced is this stand-in, and `liveAccent` (accentTheme.ts) turns it into
 * the grey the theme can show.
 */
export const GRAPHITE_ACCENT = '#737373'

/** The accent as whatever the person picked, for inline styles. */
export const ACCENT = 'var(--color-primary)'

/** Money in, on track, done: emerald-500. */
export const MONEY_IN = '#10b981'

/** Money out, over, late, delete: red-500. */
export const MONEY_OUT = '#ef4444'

/** Close to a line, coming up, worth a look: amber-500. */
export const CAVEAT = '#f59e0b'

/** The three meanings a figure or a mark can carry, by name. */
export const TONE = {
  good: MONEY_IN,
  bad: MONEY_OUT,
  warn: CAVEAT,
} as const

export type ToneKey = keyof typeof TONE

/** What a transaction's kind looks like wherever one is shown whole: the
 *  word, the sign in front of its amount, the amount's colour and the pill. */
export interface KindLook {
  /** "Income", for a pill or a heading. */
  label: string
  /** "income", inside a sentence. */
  noun: string
  sign: string
  color: string
  badge: string
}

export const KIND: Record<'expense' | 'inflow' | 'transfer', KindLook> = {
  expense: {
    label: 'Expense',
    noun: 'expense',
    sign: '−',
    color: MONEY_OUT,
    badge: 'bg-red-50 text-red-600 dark:bg-red-500/10 dark:text-red-400',
  },
  inflow: {
    label: 'Income',
    noun: 'income',
    sign: '+',
    color: MONEY_IN,
    badge: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-500/10 dark:text-emerald-400',
  },
  transfer: {
    label: 'Transfer',
    noun: 'transfer',
    sign: '',
    color: ACCENT,
    badge: 'bg-blue-50 text-blue-700 dark:bg-blue-500/10 dark:text-blue-400',
  },
}

/**
 * The greys every chart draws its frame in, so the frame reads as one thing
 * across Insights and an account's trend: slate-400 at different strengths.
 * Recharts writes these as SVG attributes, which cannot resolve var().
 */
export const chartTheme = {
  /** Axis labels. */
  tick: QUIET,
  tickSize: 10,
  /** The horizontal grid. */
  grid: 'rgba(148,163,184,0.12)',
  /** The zero line on the trend chart. */
  zero: 'rgba(148,163,184,0.4)',
  /** A line you read the data against: net worth's zero, the forecast's today. */
  marker: 'rgba(148,163,184,0.45)',
  /** The column under the pointer on a bar chart. */
  cursor: 'rgba(148,163,184,0.08)',
} as const
