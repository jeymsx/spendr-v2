import { useEffect, useMemo, useState } from 'react'

import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { IconChevronLeft } from '@/shared/components/Icons'
import { useBackGuard } from '@/shared/hooks/useBackGuard'
import { fmt, baseSymbol, baseDecimals, zeroAmount } from '@/shared/lib/money/money'
import { moneyChangeHandler, parseMoney } from '@/shared/lib/money/moneyInput'
import { useTheme } from '@/shared/providers/ThemeContext'
import Button from '@/shared/ui/Button'
import Divider from '@/shared/ui/Divider'
import IconButton from '@/shared/ui/IconButton'
import PickSelect from '@/shared/ui/PickSelect'
import Segmented from '@/shared/ui/Segmented'

import PeopleSplit, { EMPTY_SPLIT, resolveSplitValue } from './PeopleSplit'

import type { ResolvedSplit, SplitValue } from './PeopleSplit'
import type { Category } from '@/types'

/**
 * Dividing one expense, on a screen of its own.
 *
 * ── Why it is not on the form ──
 *
 * It was, and the form stopped being a form. Logging an expense is meant to be
 * amount, category, account, done - and a category rail followed by a split
 * button followed by a name field followed by an amount field followed by a
 * row of chips is not that. Every one of those controls is for something most
 * expenses never do.
 *
 * So the form keeps ONE row, and everything about dividing lives here. The
 * common case gets its speed back and the uncommon case gets room.
 *
 * ── Why a full-screen surface rather than a sheet ──
 *
 * Two modes, each with a list you add rows to, a running remainder and its own
 * scroll. That is a task with sub-state, which is a page by this app's own
 * rule - and a sheet would also have to open the category picker, which is a
 * sheet over a sheet with no clear way back.
 *
 * It is rendered in the form's tree rather than routed, because the expense
 * does not exist yet. A route would mean marshalling an unsaved draft out and
 * back through history, and losing it to any refresh.
 *
 * ── The two divisions are different questions ──
 *
 * BY CATEGORY splits one expense you paid entirely into several rows you paid
 * entirely. Nothing is owed to anybody; the money is just filed in more than
 * one place.
 *
 * WITH PEOPLE keeps the expense whole and records that part of it is coming
 * back. The full amount still left your account - your bank agrees - so the
 * expense stays at face value and each person's share becomes a receivable
 * that refunds this purchase when they settle.
 *
 * They compose: a dinner can be split across two categories AND owed by three
 * people. When it is, each person can be pinned to the category their share
 * is for - so repaying refunds the part it came from rather than all of it
 * landing on whichever leg happened to be written first. Unpinned means the
 * whole purchase, which is the default and needs no extra field.
 */
/**
 * A category, as the platform's own dropdown.
 *
 * A picker sheet is right when choosing the category IS the task - the add
 * form's rail is a grid of glyphs you swipe, and it earns its screen. Here it
 * is one field in a row, repeated per row, and opening a full sheet for each
 * one is a lot of ceremony to change a word. The native control also brings
 * the wheel on iOS, type-ahead on a keyboard, and VoiceOver for free.
 *
 * The glyph stays beside it, because a bare <select> cannot show one and the
 * colour is most of how a category is recognised.
 *
 * colorScheme is not decoration: without it the OPTION LIST renders in the
 * system theme rather than the app's, so a dark app opens a white dropdown.
 * Same fix the report month selector uses.
 */
interface CategorySelectProps {
  categories: Category[]
  value: string | undefined
  onChange: (cat: Category | undefined) => void
  label: string
}

function CategorySelect({ categories, value, onChange, label }: CategorySelectProps) {
  const { theme } = useTheme()
  return (
    <PickSelect
      value={value ?? ''}
      onChange={(e: { target: { value: string } }) => onChange(categories.find(c => c.name === e.target.value))}
      aria-label={label}
      className="flex-1 min-w-0 bg-transparent outline-none text-14 font-semibold
        text-slate-800 dark:text-white"
      style={{ colorScheme: theme === 'dark' ? 'dark' : 'light' }}
      placeholder="Choose a category"
      options={categories.map(c => ({ value: c.name, label: c.name }))}
    />
  )
}

/** A row after the first: its category, and what was typed for it. */
export interface DivideLeg {
  cat: Category | null | undefined
  amountStr: string
}

/** What Done hands back: the rows, the people, and the split as typed. */
export interface DivideResult {
  legs: Array<{ category: string; amount: number }> | null
  people: ResolvedSplit['owed'] | null
  split: SplitValue | null
}

export interface DivideScreenProps {
  open?: boolean
  onClose?: () => void
  total?: number
  categories?: Category[]
  initialCategory?: Category | null
  initialLegs?: DivideLeg[] | null
  initialSplit?: SplitValue | null
  onApply: (result: DivideResult) => void
  currency?: string | null
}

export default function DivideScreen({
  open = true,
  onClose,
  total = 0,
  categories = [],
  initialCategory = null,
  initialLegs = null,
  initialSplit = null,
  onApply,
  /* The expense being divided, so every slice of it carries the same mark. */
  currency,
}: DivideScreenProps) {
  // System Back closes this screen, back to the expense, as its own Back does.
  useBackGuard(open, () => {
    onClose?.()
  })
  const [tab, setTab] = useState('categories')
  const [head, setHead] = useState<Category | null | undefined>(null)
  const [rest, setRest] = useState<DivideLeg[]>([])
  const [split, setSplit] = useState(EMPTY_SPLIT)

  useEffect(() => {
    if (!open) return
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setHead(initialCategory ?? categories[0] ?? null)
    setRest(initialLegs ?? [])
    setSplit(initialSplit ?? EMPTY_SPLIT)
    /* Open on the side that already has something on it. Reopening a division
       to edit the people and landing on an empty category list reads as if
       the work was lost - it was not, it was one tap away, which is worse
       than lost because you cannot tell. */
    setTab(initialSplit?.people?.length && !initialLegs?.length ? 'people' : 'categories')
  }, [open, initialCategory, categories, initialLegs, initialSplit])

  // ── By category ──────────────────────────────────────────────────────────
  const allocated = useMemo(() => rest.reduce((s, l) => s + parseMoney(l.amountStr), 0), [rest])
  const headAmount = Math.round((total - allocated) * 100) / 100
  const overCat = headAmount < -0.005

  const usedCats = new Set([head?.name, ...rest.map(l => l.cat?.name)].filter(Boolean))
  const freeCats = categories.filter(c => !usedCats.has(c.name))

  const setLeg = (i: number, patch: Partial<DivideLeg>) =>
    setRest(r => r.map((l, n) => (n === i ? { ...l, ...patch } : l)))
  const addLeg = () => {
    const next = freeCats[0]
    if (next) setRest(r => [...r, { cat: next, amountStr: '' }])
  }

  /* The categories this purchase is actually filed under, for pinning a
     person's share to one of them. Empty until there is more than one, so
     the people tab stays a name and an amount for an ordinary split. */
  const legCategories = useMemo(
    () => (rest.length > 0 ? [head, ...rest.map(l => l.cat)].filter((c): c is Category => !!c) : []),
    [head, rest],
  )

  const resolved = useMemo(() => resolveSplitValue(split, total), [split, total])

  const legsValid = rest.length === 0 || (headAmount > 0.005 && rest.every(l => l.cat && parseMoney(l.amountStr) > 0))
  const peopleValid = !resolved || resolved.valid
  const ready = legsValid && peopleValid && (rest.length > 0 || !!resolved?.owed.length)

  const apply = () =>
    onApply({
      legs:
        rest.length > 0
          ? [
              { category: head!.name, amount: headAmount },
              ...rest.map(l => ({ category: l.cat!.name, amount: parseMoney(l.amountStr) })),
            ]
          : null,
      /* Resolved to exact pesos here, so nothing downstream has to know a
       mode existed. A person owing nothing is not a debt. */
      people: resolved?.owed.length ? resolved.owed : null,
      split: resolved?.owed.length ? split : null,
    })

  /* Sized in `ch` from its own contents, the way the budget editor does it.
     A fixed width right-aligns the digits but strands the peso sign at the
     far end of an empty box - "P      50" rather than "P50". `ch` is exact
     here because the figures are tabular. */
  const amountInput =
    'shrink-0 text-right text-14 font-semibold tabular-nums ' +
    'bg-transparent outline-none text-slate-800 dark:text-white ' +
    'placeholder-slate-300 dark:placeholder-slate-600'
  /** @param {string} text */
  const amountWidth = (text: string) => ({ width: text ? `${text.length + 0.5}ch` : '4.5ch' })

  return (
    /* An ordinary page in the route's own slot, NOT an overlay.
 
       It was `fixed inset-0 bg-page` first, and that was visibly wrong: in
       dark mode the app's background is a gradient on <html> and body is
       transparent, so any full-screen element painting its own colour lays a
       flat slab over it. The fix is not a better colour - it is to stop
       covering the page and start BEING it. AddExpense renders this instead
       of the form while it is open, so the real background shows through
       because nothing is in front of it.
 
       That also drops the design-ok waiver this needed as an overlay. */
    <div className="pb-page">
      <header className="flex items-center gap-3 px-4 pt-safe-header pb-3">
        <IconButton label="Back to the expense" onClick={onClose}>
          <IconChevronLeft />
        </IconButton>
        <div className="flex-1 min-w-0">
          <h1 className="text-17 font-semibold text-slate-900 dark:text-white truncate">Divide this expense</h1>
          <p className="text-11 text-slate-400 dark:text-slate-500 tabular-nums">{fmt(total, currency)} total</p>
        </div>
      </header>

      <div className="px-4 pb-3">
        <Segmented
          value={tab}
          onChange={setTab}
          options={[
            { value: 'categories', label: 'By category' },
            { value: 'people', label: 'With people' },
          ]}
        />
      </div>

      <div className="px-4 pb-6">
        {tab === 'categories' ? (
          <>
            <p className="text-12 text-slate-400 dark:text-slate-500 mb-3">The first row takes whatever is left.</p>

            <div className="flex items-center gap-3 py-3">
              <span
                className="cat-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                style={{ '--cat-color': head?.color ?? '#64748b' } as React.CSSProperties}
                aria-hidden="true"
              >
                <CategoryGlyph cat={head} size={16} emoji="🏷️" />
              </span>
              <CategorySelect
                categories={categories}
                value={head?.name}
                onChange={setHead}
                label="Category for the first row"
              />
              <span
                className={`text-14 font-semibold tabular-nums shrink-0 ${
                  overCat ? 'text-red-500 dark:text-red-400' : 'text-slate-800 dark:text-white'
                }`}
              >
                {fmt(headAmount, currency)}
              </span>
            </div>

            {rest.map((leg, i) => (
              <div key={i}>
                <Divider />
                <div className="flex items-center gap-3 py-3">
                  <span
                    className="cat-tile w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                    style={{ '--cat-color': leg.cat?.color ?? '#64748b' } as React.CSSProperties}
                    aria-hidden="true"
                  >
                    <CategoryGlyph cat={leg.cat} size={16} emoji="🏷️" />
                  </span>
                  <CategorySelect
                    categories={categories}
                    value={leg.cat?.name}
                    onChange={cat => setLeg(i, { cat })}
                    label={`Category for row ${i + 2}`}
                  />
                  {/* The peso sign belongs on an editable figure as much as on
                      a rendered one - without it the typed rows read as bare
                      numbers next to the formatted first row. */}
                  <span className="flex items-baseline gap-0.5 shrink-0">
                    <span className="text-14 font-medium text-slate-400 dark:text-slate-500">
                      {baseSymbol(currency)}
                    </span>
                    <input
                      value={leg.amountStr}
                      onChange={moneyChangeHandler(v => setLeg(i, { amountStr: v }), baseDecimals(currency))}
                      inputMode="decimal"
                      placeholder={zeroAmount(currency)}
                      aria-label={`Amount for ${leg.cat?.name ?? 'this category'}`}
                      style={amountWidth(leg.amountStr)}
                      className={amountInput}
                    />
                  </span>
                  <button
                    type="button"
                    onClick={() => setRest(r => r.filter((_, n) => n !== i))}
                    aria-label={`Remove ${leg.cat?.name ?? 'this category'}`}
                    className="relative hit-slop [--hit-y:-8px] [--hit-x:-8px] shrink-0 w-7 h-7 rounded-full flex items-center justify-center
                      text-slate-400 dark:text-slate-500
                      active:bg-slate-100 dark:active:bg-white/[0.06]"
                  >
                    <svg
                      width="14"
                      height="14"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2.5"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <line x1="18" y1="6" x2="6" y2="18" />
                      <line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>
            ))}

            <Divider />
            <button
              type="button"
              onClick={addLeg}
              disabled={freeCats.length === 0}
              className="press press-fade active:opacity-60 w-full py-3 text-left text-14 font-semibold text-primary
                disabled:opacity-40 disabled:text-slate-400"
            >
              + Add category
            </button>

            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-12 text-slate-400 dark:text-slate-500">
                {overCat ? 'Over by' : 'Left for the first row'}
              </span>
              <span
                className={`text-13 font-semibold tabular-nums ${
                  overCat ? 'text-red-500 dark:text-red-400' : 'text-slate-500 dark:text-slate-400'
                }`}
              >
                {fmt(Math.abs(headAmount))} of {fmt(total)}
              </span>
            </div>
          </>
        ) : (
          <>
            <p className="text-12 text-slate-400 dark:text-slate-500 mb-3">
              You paid. Their shares become debts they owe you.
            </p>
            <PeopleSplit
              total={total}
              value={split}
              onChange={setSplit}
              legCategories={legCategories}
              currency={currency}
            />
          </>
        )}
      </div>

      <div className="px-4 pb-6 flex gap-2.5">
        <Button variant="secondary" className="flex-1" onClick={onClose}>
          Cancel
        </Button>
        <Button className="flex-[1.6]" onClick={apply} disabled={!ready}>
          Done
        </Button>
      </div>
    </div>
  )
}
