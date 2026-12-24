import { useRef } from 'react'

import { PALETTE } from '@/features/accounts/lib/accountMeta'
import { TYPE_STEPS, TYPE_USES } from '@/features/designSystem/lib/dsPages'
import { ACCENT_COLORS, CAT_COLORS } from '@/features/settings/components/Shared'
import { CATEGORY_FALLBACK, CAVEAT, DEFAULT_ACCENT, MONEY_IN, MONEY_OUT, QUIET } from '@/shared/lib/tones'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import { cx } from '@/shared/ui/cx'
import Divider from '@/shared/ui/Divider'
import {
  EASE_EXIT,
  EASE_MOVE,
  EASE_OUT,
  EASE_SETTLE,
  EASE_SHEET,
  EASE_SWIPE,
  prefersReducedMotion,
} from '@/shared/ui/motion'

import { DsSection, Lead, LiveVar, Rules, Specimen, Swatch, TokenList, Unsettled } from './Kit'

/*
 * The foundations: what every screen shares before any component is drawn.
 * Numbers are read live from index.css, pro.css and ui/motion.ts wherever the
 * code has them, so this page cannot drift from the app.
 */

export function Principles() {
  return (
    <>
      <Lead>
        Spendr is a local-first money app for the Philippines, used every day by two people. Every rule on these pages
        comes from that, or from a correction the owner made.
      </Lead>
      <DsSection title="What every screen is trying to be">
        <Rules
          items={[
            {
              rule: 'Simple beats more',
              why: 'Two daily users, not a market. A feature that makes logging slower is a loss even if it is clever.',
            },
            {
              rule: 'Calm, not loud',
              why: 'Money is stressful enough. No glows, no gradients, no bounce. Two exceptions: the fun of Wrapped, and the light under Ask Spendr, which shows it’s listening or thinking.',
            },
            {
              rule: 'Lists are cards',
              why: 'A heading, then one card with hairline rows. Flat full-bleed lists read as off-brand.',
            },
            {
              rule: 'Rounded, blue, big type',
              why: 'Big rounded cards, pill buttons, the accent blue, navy at night, large figures. The computer keeps the same look.',
            },
            {
              rule: 'Both layouts, always',
              why: 'The phone is where money gets logged; the computer is where it gets read. A feature lives in both.',
            },
            {
              rule: 'Nothing jumps',
              why: 'Content that shifts when something loads is the clearest sign of an app that was not finished.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

/* ── Colour ────────────────────────────────────────────────────────────── */

const SURFACES = [
  { name: 'Page', v: '--surface-page', note: 'What the app sits on. bg-page' },
  { name: 'Panel', v: '--surface-panel', note: 'A sheet or modal. bg-panel' },
  { name: 'Lifted', v: '--surface-lifted', note: 'Floats above a panel. bg-lifted' },
  { name: 'Edge', v: '--surface-edge', note: 'The 1px line round a card or a field. border-edge' },
]

const DESKTOP_TOKENS = [
  ['--d-bg', 'Ground'],
  ['--d-panel', 'Panel'],
  ['--d-sunken', 'Sunken'],
  ['--d-border', 'Hairline'],
  ['--d-text', 'Ink'],
  ['--d-text-2', 'Ink 2'],
  ['--d-text-3', 'Ink 3'],
  ['--d-pos', 'Money in'],
  ['--d-neg', 'Money out'],
  ['--d-warn', 'Warning'],
]

export function Colour() {
  return (
    <>
      <Lead>
        One accent, picked by the person in Settings, carries every “this is chosen” and “do this”. Everything else is
        slate and the three surfaces.
      </Lead>
      <DsSection title="Accent" note="Live">
        <TokenList
          rows={[
            {
              name: 'Primary',
              note: 'Buttons, chosen segments, links. bg-primary',
              lead: <Swatch color="var(--color-primary)" />,
              value: <LiveVar name="--color-primary" />,
            },
            {
              name: 'On primary',
              note: 'Text on the accent: white, or ink on a pale accent',
              lead: <Swatch color="var(--color-on-primary, #fff)" ring />,
              value: <LiveVar name="--color-on-primary" />,
            },
          ]}
        />
        <TokenList
          rows={ACCENT_COLORS.map(a => ({ name: a.name, note: a.hint, lead: <Swatch color={a.hex} />, value: a.hex }))}
        />
      </DsSection>
      <DsSection title="Surfaces" note="Live, follows the theme">
        <TokenList
          rows={SURFACES.map(s => ({
            name: s.name,
            note: s.note,
            lead: <Swatch color={`var(${s.v})`} ring />,
            value: <LiveVar name={s.v} />,
          }))}
        />
      </DsSection>
      <DsSection title="Meaning" note="shared/lib/tones">
        <TokenList
          rows={[
            {
              name: 'Money in, on track',
              note: 'emerald-500 / 400 at night',
              lead: <Swatch color={MONEY_IN} />,
              value: 'MONEY_IN',
            },
            {
              name: 'Money out, over, delete',
              note: 'red-500 / 400 at night',
              lead: <Swatch color={MONEY_OUT} />,
              value: 'MONEY_OUT',
            },
            {
              name: 'A caveat, close to a limit',
              note: 'amber-500 / 400 at night',
              lead: <Swatch color={CAVEAT} />,
              value: 'CAVEAT',
            },
            { name: 'Quiet text', note: 'slate-400 / 500 at night', lead: <Swatch color={QUIET} />, value: 'QUIET' },
            {
              name: 'No category',
              note: 'slate-500, the tile of a row with none',
              lead: <Swatch color={CATEGORY_FALLBACK} />,
              value: 'CATEGORY_FALLBACK',
            },
            {
              name: 'Default accent',
              note: 'Azure, before anyone picks one',
              lead: <Swatch color={DEFAULT_ACCENT} />,
              value: 'DEFAULT_ACCENT',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Data colours" note="Categories and accounts">
        <Specimen label="Categories" className="flex flex-wrap gap-2">
          {CAT_COLORS.map(c => (
            <Swatch key={c} color={c} />
          ))}
        </Specimen>
        <Specimen label="Accounts" className="flex flex-wrap gap-2">
          {PALETTE.map(c => (
            <Swatch key={c} color={c} />
          ))}
        </Specimen>
      </DsSection>
      <DsSection title="Computer tokens" note="pro.css, live">
        <TokenList
          rows={DESKTOP_TOKENS.map(([v, name]) => ({
            name,
            note: v,
            lead: <Swatch color={`var(${v})`} ring />,
            value: <LiveVar name={v} />,
          }))}
        />
        <p className="px-1 text-12 text-slate-400 dark:text-slate-500">
          These only resolve with the computer's stylesheet loaded; on the phone they read “not set”.
        </p>
      </DsSection>
      <DsSection title="Where the code disagrees">
        <Unsettled
          items={[
            'Two token sets: the phone writes slate-* with dark: pairs, the computer has --d-* roles. One set of role tokens (ground, surface, raised, line, ink, muted) should serve both.',
          ]}
        />
      </DsSection>
    </>
  )
}

/* ── Type ──────────────────────────────────────────────────────────────── */

export function Type() {
  return (
    <>
      <Lead>
        Inter, at named sizes only. text-13, never text-[13px]: the check fails a build that invents a new size.
      </Lead>
      <DsSection title="The scale">
        <Card clip>
          {TYPE_STEPS.map((px, i) => (
            <div key={px}>
              {i > 0 && <Divider inset="row" />}
              <div className="flex items-baseline gap-3 px-4 py-2.5">
                <span className="w-12 shrink-0 text-12 font-mono text-slate-400">{px}</span>
                <span
                  className="flex-1 min-w-0 truncate font-semibold text-slate-800 dark:text-white"
                  style={{ fontSize: px, lineHeight: 1.2 }}
                >
                  {/* The year Wrapped's sizes show the kind of number they carry: a phone is too narrow for a peso amount at 112. */}
                  {px >= 88 ? '341' : px >= 32 ? '₱12,480' : px >= 22 ? 'Groceries' : 'Groceries at SM'}
                </span>
                {TYPE_USES[px] && (
                  <span className="shrink-0 text-12 text-slate-400 dark:text-slate-500">{TYPE_USES[px]}</span>
                )}
              </div>
            </div>
          ))}
        </Card>
      </DsSection>
      <DsSection title="Rules">
        <Rules
          items={[
            {
              rule: 'Figures are tabular',
              why: 'A balance that changes must not change width. tabular-nums on every amount that moves.',
            },
            {
              rule: 'Semibold for names and numbers',
              why: 'Body stays regular. Bold above 600 reads heavy on a small screen.',
            },
            {
              rule: 'Wrapped sizes stay in Wrapped',
              why: '44, 56 and 64 are one-number-per-screen story sizes, read at arm’s length.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

/* ── Shape and depth ───────────────────────────────────────────────────── */

export function Shape() {
  return (
    <>
      <Lead>Big, soft corners and almost no shadow. Depth comes from the surface colour, not from blur.</Lead>
      <DsSection title="Radii" note="tailwind.config.js">
        <Specimen
          label="The steps"
          note="Fixed-size tiles, so the corner reads the same on a phone and a wide screen."
          className="grid grid-cols-3 sm:grid-cols-5 gap-3"
        >
          {[
            ['rounded-xl', '12px', 'Chips, tiles'],
            ['rounded-2xl', '18px', 'Cards (default)'],
            ['rounded-3xl', '24px', 'Hero cards'],
            ['rounded-4xl', '30px', 'Large panels'],
            ['rounded-full', 'pill', 'Buttons, fields'],
          ].map(([cls, px, use]) => (
            <div key={cls} className="flex flex-col items-center gap-1.5">
              <div
                className={cx(
                  'w-16 h-16 bg-slate-100 border border-slate-200 dark:bg-white/[0.06] dark:border-white/10',
                  cls,
                )}
              />
              <p className="text-12 font-semibold text-slate-700 dark:text-slate-200">{px}</p>
              <p className="text-11 text-slate-400 text-center">{use}</p>
            </div>
          ))}
        </Specimen>
      </DsSection>
      <DsSection title="Surfaces">
        <Specimen label="Card's two surfaces" className="grid grid-cols-2 gap-3">
          <Card padding="md">
            <p className="text-13 font-semibold text-slate-800 dark:text-white">Raised</p>
            <p className="text-12 text-slate-400 mt-0.5">The page’s cards. .card owns fill, hairline and shadow.</p>
          </Card>
          <Card padding="md" surface="recessed">
            <p className="text-13 font-semibold text-slate-800 dark:text-white">Recessed</p>
            <p className="text-12 text-slate-400 mt-0.5">A group inside a sheet that is already raised.</p>
          </Card>
        </Specimen>
      </DsSection>
      <DsSection title="Not at full strength">
        <Specimen label="40, 50 and 60%" note="Cannot be used, over and done, busy.">
          {[40, 50, 60].map(n => (
            <span
              key={n}
              className="px-4 h-10 inline-flex items-center rounded-full bg-primary text-on-primary text-14 font-semibold"
              style={{ opacity: n / 100 }}
            >
              {n}%
            </span>
          ))}
        </Specimen>
        <TokenList
          rows={['--scrim-soft', '--scrim', '--scrim-photo', '--scrim-frost', '--scrim-veil'].map((v, i) => ({
            name: ['Beside something still read', 'Behind a sheet', 'Round a picture', 'Under words with no panel'][i],
            note: v,
            lead: <Swatch color={`var(${v})`} ring />,
            value: <LiveVar name={v} />,
          }))}
        />
      </DsSection>
      <DsSection title="Rules">
        <Rules
          items={[
            {
              rule: 'Corners by name, never in pixels',
              why: 'xl inside a row, 2xl for cards and fields, 3xl for the card a page is about, --radius-sheet for a sheet, full for buttons and chips. There were ten others in between.',
            },
            {
              rule: 'Lights out has no blue in its greys',
              why: 'Beside true black a slate reads as a colour. The card is told apart by its edge.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

/* ── Motion ────────────────────────────────────────────────────────────── */

const CURVES = [
  { name: 'Out', note: 'Arrivals and settles. EASE_OUT, --ease-out', value: EASE_OUT },
  { name: 'Exit', note: 'Leaving: on its way from the first frame. EASE_EXIT, --ease-exit', value: EASE_EXIT },
  { name: 'Move', note: 'A row opening or closing in place. EASE_MOVE, --ease-move', value: EASE_MOVE },
  { name: 'Sheet', note: 'A surface arriving from an edge. EASE_SHEET, --ease-sheet', value: EASE_SHEET },
  { name: 'Settle', note: 'A press letting go. EASE_SETTLE, --ease-settle', value: EASE_SETTLE },
  {
    name: 'Swipe',
    note: 'A page a thumb let go of, finishing on its own. EASE_SWIPE, --ease-swipe',
    value: EASE_SWIPE,
  },
]

/** By role, quickest first. Each is a value the app already used most. */
const DURATIONS = [
  { name: 'Press in', token: '--press-in', note: 'How fast a press answers' },
  { name: 'Instant', token: '--dur-instant', note: 'A hover tint on a dense desktop list' },
  { name: 'Quick', token: '--dur-quick', note: 'A colour or a fade answering a hover, a focus or a pick' },
  { name: 'Base', token: '--dur-base', note: 'A control changing state: a switch, a segment, a chevron' },
  { name: 'Slow', token: '--dur-slow', note: 'Something bigger moving: a fill, a reveal, a sliding pill' },
  { name: 'Press out', token: '--press-out', note: 'The settle when the finger lifts' },
  { name: 'Morph', token: '--dur-morph', note: 'A surface turning into another: the card flip, the zoom' },
  { name: 'Slower', token: '--dur-slower', note: 'A colour washing over a whole meter while you read it' },
]

const points = (bezier: string) => (bezier.match(/[\d.]+/g) ?? []).map(Number)

interface CurvePlotProps {
  bezier: string
}

/** The curve, drawn, and a dot that runs it when pressed. */
function CurvePlot({ bezier }: CurvePlotProps) {
  const [x1, y1, x2, y2] = points(bezier)
  const dot = useRef<HTMLSpanElement>(null)
  const run = () => {
    const el = dot.current
    if (!el || prefersReducedMotion()) return
    const track = el.parentElement?.clientWidth ?? 0
    el.animate([{ transform: 'translateX(0)' }, { transform: `translateX(${Math.max(0, track - 32)}px)` }], {
      duration: 700,
      easing: bezier,
      fill: 'forwards',
    })
  }
  return (
    <div className="flex items-center gap-4">
      <svg viewBox="-4 -4 108 108" className="w-16 h-16 shrink-0" aria-hidden="true">
        <rect x="0" y="0" width="100" height="100" rx="8" className="fill-slate-50 dark:fill-white/[0.04]" />
        <path
          d={`M0 100 C ${x1 * 100} ${100 - y1 * 100}, ${x2 * 100} ${100 - y2 * 100}, 100 0`}
          fill="none"
          stroke="var(--color-primary)"
          strokeWidth="3"
          strokeLinecap="round"
        />
      </svg>
      <div className="flex-1 h-8 rounded-full bg-slate-100 dark:bg-white/[0.06] relative overflow-hidden">
        <span ref={dot} className="absolute top-1 left-1 w-6 h-6 rounded-full bg-primary" />
      </div>
      <Button size="xs" variant="tint" className="px-3" onClick={run}>
        Run
      </Button>
    </div>
  )
}

export function Motion() {
  return (
    <>
      <Lead>
        Things settle, they never overshoot. Quick to answer a thumb, slow to let go. Reduce motion (the phone’s, or
        Spendr’s own switch) stops all of it.
      </Lead>
      <DsSection title="Curves" note="shared/ui/motion.ts">
        {CURVES.map(c => (
          <Specimen key={c.name} label={`${c.name}: ${c.value}`} note={c.note} className="block">
            <CurvePlot bezier={c.value} />
          </Specimen>
        ))}
      </DsSection>
      <DsSection title="Durations" note="index.css, live. Tailwind: duration-quick; script: DUR_QUICK">
        <TokenList rows={DURATIONS.map(d => ({ ...d, value: <LiveVar name={d.token} /> }))} />
      </DsSection>
      <DsSection title="Press">
        <Specimen label="Press and hold each one">
          <Button className="px-5">Button, 0.97</Button>
          <div
            className="press press-icon w-11 h-11 rounded-full bg-primary/10 text-primary flex items-center justify-center text-13 font-semibold select-none"
            role="presentation"
          >
            0.9
          </div>
          <div
            className="press press-chip h-9 px-4 rounded-full bg-slate-100 dark:bg-white/[0.06] text-slate-700 dark:text-slate-200 flex items-center text-13 font-semibold select-none"
            role="presentation"
          >
            Chip, 0.97
          </div>
          <div
            className="press press-fade h-9 px-1 flex items-center text-13 font-semibold accent-ink select-none active:opacity-60"
            role="presentation"
          >
            Text, dims
          </div>
          {/* design-ok: a thumb floats over its track, so it keeps its shadow. */}
          <div
            className="press press-grab w-5 h-5 rounded-full bg-white border border-edge dark:border-white/20 shadow-[0_1px_6px_rgba(0,0,0,0.25)]"
            role="presentation"
            title="Slider thumb, 1.1"
          />
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Springs are critically damped',
              why: 'bounce: 0. A released sheet keeps the speed the finger gave it, then settles. spring() in shared/ui/motion.ts.',
            },
            {
              rule: 'Every press is a shared class',
              why: 'press, press-chip, press-icon, press-fade, press-grab: quick in, slow out. A hand-written active:scale-* outside shared/ui fails npm run check, and so does a primitive’s control with no press.',
            },
            {
              rule: 'Rows inside a card dim, they do not shrink',
              why: 'A row shrinking away from its card’s edges reads as the list breaking. press-fade.',
            },
            {
              rule: 'Hover changes colour, never position',
              why: 'A hover that moves things makes a pointer chase its target.',
            },
            {
              rule: 'Move with transform, opacity and clip-path',
              why: 'Never width, left or top: those lay the page out every frame. A row opening its height is the one exception. A drag writes the style itself, not React state.',
            },
            {
              rule: 'What opens and closes can be caught',
              why: 'Transitions from @starting-style, not keyframes, so closing half way turns round from where it is.',
            },
            {
              rule: 'Reduce motion: nothing slides, grows or blurs',
              why: 'The phone’s setting: a prefers-reduced-motion rule beside each moving rule turns it into a short fade or one frame. Spendr’s switch finishes every CSS animation at once. Script reads prefersReducedMotion() or useReduceMotion(); Motion trees sit in MotionConfig. Spinners keep turning.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

/* ── Words ─────────────────────────────────────────────────────────────── */

export function Words() {
  return (
    <>
      <Lead>Short, plain and in sentence case. The fewer words on a screen, the more each one is read.</Lead>
      <DsSection title="Rules">
        <Rules
          items={[
            {
              rule: 'Sentence case, never all caps',
              why: 'Only the Wrapped receipts and the PDF keep caps. The check enforces it.',
            },
            {
              rule: 'No em dashes',
              why: 'They read as machine-written. Use a comma, a colon or a new sentence. The check enforces this too.',
            },
            { rule: 'Short in tight spots', why: '“vs last week”, not “vs the week before”.' },
            {
              rule: 'Plain words, no jargon',
              why: 'Most people have never heard “net worth” or “statement cycle” explained. Say what it means.',
            },
            {
              rule: 'Help lives in the help centre',
              why: 'lib/help.js is shared with the website. Keep it true when behaviour changes.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Examples">
        <TokenList
          rows={[
            { name: 'Yes', value: 'Saved', note: 'A toast after logging' },
            { name: 'No', value: 'Transaction saved successfully!', note: 'Says it twice, shouts once' },
            { name: 'Yes', value: '₱1,240 left this week', note: 'A budget caption' },
            { name: 'No', value: 'Remaining budget for the current week', note: 'Longer, says less' },
          ]}
        />
      </DsSection>
    </>
  )
}
