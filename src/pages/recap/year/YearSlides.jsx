import { MONTH_NAMES } from '../../../lib/recap'
import { fmt } from '../../../lib/money'
import { heroAmount, percent } from '../../../lib/recapCopy'
import { Piece, Stack, useSlide } from '../parts'
import { Art } from '../art'
import { artUrl, glassForEmoji } from '../assets'

/*
 * The yearly Wrapped's slides (yearData.js yearSlides has the order).
 *
 * Calm by rule (DESIGN.md, The yearly Wrapped): the slide's colour, white
 * words, one big number and one glass picture. Built from the monthly
 * story's parts - Stack and Piece for the entrance, Art for the glass - so a
 * year and a month move the same way.
 */

/** @typedef {import('./yearData').YearWrapped} YearWrapped */

/** A year is read in whole pesos: "₱68,554", never "₱68,554.00". @param {number} v @param {string} code */
const money = (v, code) => fmt(Math.round(v), code).replace(/[.,]00$/, '')

/** The big number's size: as large as it fits on a phone. @param {string} text */
function heroSize(text) {
  const n = String(text).length
  return n <= 4 ? 'text-112' : n <= 7 ? 'text-88' : n <= 9 ? 'text-64' : 'text-56'
}

/** "March 14" from "2026-03-14". @param {string} day */
function dayName(day) {
  const [, m, d] = day.split('-').map(Number)
  return `${MONTH_NAMES[m - 1]} ${d}`
}

/** @param {{children: import('react').ReactNode}} props */
function Label({ children }) {
  return <Piece><p className="text-17 font-semibold text-white/90">{children}</p></Piece>
}

/** @param {{text: string, className?: string}} props */
function Hero({ text, className = '' }) {
  return (
    <Piece>
      <p className={`${heroSize(text)} font-bold leading-[0.92] tracking-[-0.05em] tabular-nums text-white ${className}`}>{text}</p>
    </Piece>
  )
}

/** @param {{children: import('react').ReactNode, className?: string}} props */
function Body({ children, className = '' }) {
  return <Piece className={className}><p className="text-17 leading-snug text-white/90">{children}</p></Piece>
}

/** A figure with its label above it. @param {{label: string, value: string, note?: string}} props */
function Figure({ label, value, note }) {
  return (
    <Piece>
      <p className="text-15 text-white/85">{label}</p>
      <p className="text-34 font-bold tracking-tight tabular-nums text-white leading-tight">{value}</p>
      {note && <p className="text-15 text-white/85">{note}</p>}
    </Piece>
  )
}

/** A glass picture on a soft square, for a row. @param {{name: string, px?: number}} props */
function ArtTile({ name, px = 64 }) {
  const { pal } = useSlide()
  return (
    <span className="shrink-0 rounded-2xl bg-white/15 flex items-center justify-center" style={{ width: px, height: px }}>
      <img src={artUrl(name, pal.accent, 0)} alt="" aria-hidden="true" width={px * 0.8} height={px * 0.8} draggable={false} />
    </span>
  )
}

/** Category names to the app's glass pictures, first match wins. */
const CATEGORY_GLASS = /** @type {Array<[RegExp, string]>} */ ([
  [/coffee|caf[eé]|milk ?tea/i, 'coffee'],
  [/grocer|market|palengke/i, 'leaf'],
  [/food|dining|meal|restaurant|eat|snack|lunch|dinner|breakfast/i, 'food'],
  [/rent|house|home|mortgage|condo/i, 'bank'],
  [/subscri|stream/i, 'repeat'],
  [/bill|utilit|electric|water|internet|phone|load/i, 'receipt'],
  [/transport|grab|taxi|fare|gas|fuel|car|commute|travel|trip/i, 'globe'],
  [/shop|cloth|mall|online/i, 'bag'],
  [/health|medic|pharm|doctor/i, 'heart'],
  [/gift|family|padala/i, 'gift'],
  [/save|invest/i, 'piggy'],
  [/fun|entertain|movie|game|night/i, 'party'],
  [/school|educ|tuition|book/i, 'note'],
])

/** The glass for a category: by its name, then its emoji, then a receipt. @param {string} name @param {string|null} icon */
const glassOf = (name, icon) => CATEGORY_GLASS.find(([re]) => re.test(name))?.[1] ?? ((icon && glassForEmoji(icon)) || 'receipt')

/** @param {{y: YearWrapped}} props */
export function YearIntro({ y }) {
  const r = y.recap
  return (
    <Stack className="relative h-full flex flex-col px-6 pb-4">
      <div className="relative flex-1 min-h-0">
        <Art name="gift" size="min(62cqw, 40cqh)" className="left-1/2 top-[12%] -translate-x-1/2" delay={0.1} shadow />
      </div>
      <Label>{r.partial ? `Your year in money, since ${MONTH_NAMES[Number(r.firstMonth.slice(5)) - 1]}` : 'Your year in money'}</Label>
      <Hero text={String(r.year)} />
      <Body className="mt-3">{r.transactionCount.toLocaleString('en-US')} transactions and {r.activeMonths === 12 ? 'twelve months' : `${r.activeMonths} months`}, wrapped up.</Body>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearSpent({ y }) {
  const { currency } = useSlide()
  const r = y.recap
  const perDay = r.trackedDays > 0 ? Math.max(0, r.spent) / r.trackedDays : 0
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      <Label>This year you spent</Label>
      <Hero text={heroAmount(r.spent, currency)} />
      <Body className="mt-2">About {money(perDay, currency)} a day</Body>
      <div className="relative flex-1 min-h-0">
        <Art name="coins" size="min(44cqw, 26cqh)" className="left-1/2 top-[10%] -translate-x-1/2" delay={0.3} />
      </div>
      <div className="flex flex-col gap-4">
        {r.income > 0 && <Figure label="Came in" value={money(r.income, currency)} />}
        {r.income > 0 && <Figure label="You kept" value={money(Math.max(0, r.net), currency)} note={r.savingsRate != null && r.net > 0 ? `${percent(r.savingsRate)} of what came in` : undefined} />}
      </div>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearMonths({ y }) {
  const { currency } = useSlide()
  const r = y.recap
  const max = Math.max(...r.months.map(m => m.spent), 1)
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      <Label>Your biggest month</Label>
      <Hero text={r.peak?.label ?? '-'} />
      <Body className="mt-2">
        {r.peak ? `${money(r.peak.spent, currency)}.` : ''}
        {r.lightest ? ` ${r.lightest.label} was the lightest, at ${money(r.lightest.spent, currency)}.` : ''}
      </Body>
      <Piece className="flex-1 min-h-0 mt-6 flex items-end gap-1.5" >
        <div className="w-full h-full flex items-end gap-1.5" role="img" aria-label={`Spending each month of ${r.year}`}>
          {r.months.map((m, i) => (
            <div key={m.month} className="flex-1 h-full flex flex-col justify-end items-center gap-2">
              <div
                className={`w-full rounded-lg ${m.month === r.peak?.month ? 'bg-white' : 'bg-white/30'}`}
                style={{ height: `${Math.max(m.active ? 3 : 0, (m.spent / max) * 85)}%` }}
              />
              <span className="text-12 font-semibold text-white/85">{MONTH_NAMES[i][0]}</span>
            </div>
          ))}
        </div>
      </Piece>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearCategories({ y }) {
  const { currency } = useSlide()
  const r = y.recap
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4" gap={0.08}>
      <Label>Top categories</Label>
      {r.grew && <Body className="mt-1">{r.grew.name} grew the most, up {r.grew.pct}% after June.</Body>}
      <div className="mt-6 flex flex-col gap-4">
        {r.categories.slice(0, 5).map((c, i) => (
          <Piece key={c.name} className="flex items-center gap-4">
            <span className="w-8 text-38 font-bold tracking-tight text-white text-center leading-none">{i + 1}</span>
            <ArtTile name={glassOf(c.name, c.icon)} />
            <span className="flex-1 min-w-0">
              <span className="block text-18 font-bold text-white truncate">{c.name}</span>
              <span className="block text-14 text-white/85 tabular-nums">{money(c.amount, currency)} · {percent(c.share)}</span>
            </span>
          </Piece>
        ))}
      </div>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearBiggest({ y }) {
  const { currency } = useSlide()
  const r = y.recap
  const b = r.biggest
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      {b && (
        <>
          <Piece className="relative h-[38cqh] rounded-3xl bg-white/15">
            <Art name="bag" size="min(52cqw, 30cqh)" className="left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2" delay={0.15} />
          </Piece>
          <div className="mt-6"><Label>Biggest buy</Label></div>
          <Piece><p className="text-44 font-bold leading-tight tracking-tight text-white line-clamp-2 break-words">{b.description}</p></Piece>
          <Body className="mt-1">{money(b.amount, currency)} on {MONTH_NAMES[Number(b.month.slice(5)) - 1]} {b.day}</Body>
        </>
      )}
      {r.goTo && (
        <Piece className="mt-auto flex items-center gap-4">
          <ArtTile name="pin" px={56} />
          <span className="min-w-0">
            <span className="block text-13 text-white/85">Your go-to place</span>
            <span className="block text-17 font-bold text-white truncate">{r.goTo.label}, {r.goTo.count} visits</span>
          </span>
        </Piece>
      )}
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearDays({ y }) {
  const r = y.recap
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      <Art name="flame" size="min(30cqw, 18cqh)" className="right-4 top-[14%]" delay={0.3} />
      <Label>This year you logged on</Label>
      <Hero text={String(r.daysLogged)} />
      <Piece><p className="text-22 font-bold text-white">days out of {r.trackedDays}</p></Piece>
      <div className="mt-auto flex flex-col gap-5">
        {r.longestNoSpend && (
          <Figure label="Longest run without spending" value={`${r.longestNoSpend.days} days`} note={`${dayName(r.longestNoSpend.from)} to ${dayName(r.longestNoSpend.to)}`} />
        )}
        {r.busiestDay && (
          <Figure label="Busiest day" value={dayName(r.busiestDay.date)} note={`${r.busiestDay.count} ${r.busiestDay.count === 1 ? 'buy' : 'buys'}`} />
        )}
      </div>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearBudgets({ y }) {
  const r = y.recap
  const b = r.budgets
  if (!b) return null
  const over = r.months.filter(m => m.onBudget === false).map(m => m.label)
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      <Art name="target" size="min(28cqw, 16cqh)" className="right-4 top-0" delay={0.3} />
      <Label>Inside every budget</Label>
      <Piece>
        <p className="font-bold leading-[0.92] tracking-[-0.05em] text-white">
          <span className="text-112">{b.onBudget}</span>
          <span className="text-44 text-white/75"> of {b.tracked}</span>
        </p>
      </Piece>
      <Piece><p className="text-20 font-bold text-white">months stayed on track</p></Piece>
      <Piece className="mt-8 grid grid-cols-4 gap-2.5">
        {r.months.map(m => (
          <span
            key={m.month}
            className={`h-14 rounded-2xl flex items-center justify-center text-15 font-bold ${
              m.onBudget === true ? 'bg-white' : m.onBudget === false ? 'bg-white/[0.16] text-white' : 'border border-white/15 text-white/45'}`}
            style={m.onBudget === true ? { color: '#166534' } : undefined}
            aria-label={`${m.label}: ${m.onBudget === true ? 'on track' : m.onBudget === false ? 'went over' : 'no budgets yet'}`}
          >
            {m.label.slice(0, 3)}
          </span>
        ))}
      </Piece>
      {over.length > 0 && <Body className="mt-auto">{over.length === 1 ? `${over[0]} went over.` : `${over.slice(0, -1).join(', ')} and ${over[over.length - 1]} went over.`}</Body>}
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearNetWorth({ y }) {
  const { currency } = useSlide()
  const nw = y.recap.netWorth
  if (!nw) return null
  const up = nw.change >= 0
  // From the first month with anything in it: before that there is no year to draw.
  const pts = y.recap.months.filter(m => m.active && m.netWorthEnd != null).map(m => /** @type {number} */ (m.netWorthEnd))
  const lo = Math.min(nw.start, ...pts), hi = Math.max(nw.start, ...pts)
  const span = hi - lo || 1
  const all = [nw.start, ...pts]
  const path = all.map((v, i) => `${i ? 'L' : 'M'}${(i / Math.max(1, all.length - 1)) * 390} ${170 - ((v - lo) / span) * 150}`).join(' ')
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4">
      <Label>Your net worth {up ? 'grew' : 'fell'}</Label>
      <Hero text={nw.pct != null ? `${up ? '+' : '−'}${Math.abs(nw.pct)}%` : heroAmount(Math.abs(nw.change), currency)} />
      <Body className="mt-2">From {money(nw.start, currency)} to {money(nw.end, currency)}. Up in {nw.monthsUp} of {y.recap.activeMonths} months.</Body>
      <Art name="rocket" size="min(24cqw, 14cqh)" className="right-6 top-[46%]" delay={0.4} />
      <Piece className="absolute inset-x-0 bottom-0 h-[34cqh]">
        <svg viewBox="0 0 390 190" preserveAspectRatio="none" className="w-full h-full" aria-hidden="true">
          <path d={`${path} L390 190 L0 190 Z`} fill="rgba(255,255,255,0.14)" />
          <path d={path} fill="none" stroke="#ffffff" strokeWidth="3.5" strokeLinejoin="round" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        </svg>
      </Piece>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearBadges({ y }) {
  const { pal } = useSlide()
  const r = y.recap
  const shown = r.badges.slice(0, 6)
  const arts = ['star', 'flame', 'target', 'piggy', 'medal', 'trophy']
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4" gap={0.07}>
      <Label>Badges earned this year</Label>
      <Hero text={String(r.badges.length)} />
      <div className="mt-8 grid grid-cols-3 gap-3">
        {shown.map((b, i) => (
          <Piece key={`${b.key}-${i}`} className="rounded-3xl bg-white/[0.12] px-2 py-4 flex flex-col items-center gap-2 text-center">
            <img src={artUrl(arts[i % arts.length], pal.accent, 0)} alt="" aria-hidden="true" width={64} height={64} draggable={false} />
            <span className="text-13 font-bold leading-tight text-white">{b.name}</span>
          </Piece>
        ))}
      </div>
      {r.badges.length > shown.length && <Body className="mt-auto">And {r.badges.length - shown.length} more.</Body>}
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearPersonalitySlide({ y }) {
  const r = y.recap
  const p = y.personality
  const chips = [
    r.savingsRate != null && r.net > 0 ? `Kept ${percent(r.savingsRate)}` : null,
    r.budgets && r.budgets.onBudget > 0 ? `${r.budgets.onBudget} ${r.budgets.onBudget === 1 ? 'month' : 'months'} on budget` : null,
    `${r.daysLogged} days logged`,
  ].filter(Boolean)
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-4">
      <div className="relative flex-1 min-h-0">
        <Piece className="absolute left-1/2 top-[6%] -translate-x-1/2 rounded-full bg-white/15" style={{ width: 'min(64cqw, 38cqh)', height: 'min(64cqw, 38cqh)' }}>
          <span />
        </Piece>
        <Art name={p.top.art} size="min(48cqw, 28cqh)" className="left-1/2 top-[13%] -translate-x-1/2" delay={0.2} />
      </div>
      <Label>In {r.year} you were</Label>
      <Piece><p className="text-56 font-bold leading-[0.98] tracking-[-0.04em] text-white">{p.top.name}</p></Piece>
      <Body className="mt-2">{p.top.line}</Body>
      <Piece className="mt-5 flex flex-wrap gap-2">
        {chips.map(c => <span key={c} className="h-8 px-3.5 rounded-full bg-white/[0.18] text-14 font-semibold text-white inline-flex items-center">{c}</span>)}
      </Piece>
      {p.runnerUp && <Piece className="mt-4"><p className="text-14 text-white/85">A close second: {p.runnerUp.name}</p></Piece>}
    </Stack>
  )
}

/** @param {{y: YearWrapped, taken: boolean, onUse: () => void}} props */
export function YearPlanSlide({ y, taken, onUse }) {
  const next = y.recap.year + 1
  return (
    <Stack className="relative h-full flex flex-col px-5 pt-2 pb-2" gap={0.08}>
      <div className="px-1">
        <Label>Your game plan for</Label>
        <Hero text={String(next)} />
        <Body className="mt-1">{['One move', 'Two moves', 'Three moves'][y.plan.length - 1] ?? 'Moves'}, from your own numbers.</Body>
      </div>
      <div className="mt-5 flex flex-col gap-2.5">
        {y.plan.map(m => (
          <Piece key={m.kind} className="rounded-3xl bg-white/[0.08] px-4 py-3.5 flex gap-3.5 items-start">
            <ArtTile name={m.art} px={52} />
            <span className="min-w-0 flex flex-col gap-1">
              <span className="text-16 font-bold leading-snug text-white">{m.title}</span>
              <span className="text-13 leading-snug text-white/80">{m.why}</span>
              <span className="text-13 font-semibold text-emerald-300">{m.worthLabel}</span>
            </span>
          </Piece>
        ))}
      </div>
      <Piece className="mt-auto">
        <button
          type="button"
          data-interactive
          onClick={onUse}
          className="w-full h-[52px] rounded-full bg-white text-16 font-semibold press"
          style={{ color: '#171B26' }}
        >
          {taken ? 'See your plan' : 'Use this plan'}
        </button>
      </Piece>
    </Stack>
  )
}

/** @param {{y: YearWrapped}} props */
export function YearSummary({ y }) {
  const { currency } = useSlide()
  const r = y.recap
  const rows = [
    { label: 'I was', value: y.personality.top.name, art: y.personality.top.art },
    r.categories[0] ? { label: 'Top category', value: `${r.categories[0].name}, ${percent(r.categories[0].share)}`, art: glassOf(r.categories[0].name, r.categories[0].icon) } : null,
    r.goTo ? { label: 'Go-to place', value: `${r.goTo.label}, ${r.goTo.count} visits`, art: 'pin' } : null,
    { label: 'Days logged', value: `${r.daysLogged} of ${r.trackedDays}`, art: 'flame' },
  ].filter(Boolean)
  const kept = r.net > 0
  return (
    <Stack className="relative h-full flex flex-col px-6 pt-4 pb-2" gap={0.07}>
      <Label>{kept ? `Kept in ${r.year}` : `Spent in ${r.year}`}</Label>
      <Hero text={heroAmount(kept ? r.net : r.spent, currency)} />
      {kept && r.savingsRate != null && <Body className="mt-1">{percent(r.savingsRate)} of everything that came in</Body>}
      <div className="mt-8 flex flex-col gap-5">
        {rows.map(row => row && (
          <Piece key={row.label} className="flex items-center gap-4">
            <span className="flex-1 min-w-0">
              <span className="block text-14 text-white/85">{row.label}</span>
              <span className="block text-22 font-bold tracking-tight text-white truncate">{row.value}</span>
            </span>
            <ArtTile name={row.art} px={64} />
          </Piece>
        ))}
      </div>
    </Stack>
  )
}
