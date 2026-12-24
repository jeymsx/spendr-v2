import { Microphone01 } from '@untitledui/icons'
import { useState, useEffect, useLayoutEffect, useMemo, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'

import CategoryGlyph from '@/features/categories/components/CategoryGlyph'
import { useSmartLogging } from '@/features/logging/hooks/useSmartLogging'
import { useSmartRead } from '@/features/logging/hooks/useSmartRead'
import { useVoice } from '@/features/logging/hooks/useVoice'
import { quickParse, learnLedger } from '@/features/logging/lib/quickParse'
import { smartTrouble } from '@/features/logging/lib/smart/askSmart'
import { localDateStr } from '@/features/logging/lib/terms'
import { readSpeech } from '@/features/logging/lib/toLog/readText'
import { trailsHold, wordsFor } from '@/features/logging/lib/voice/talk'
import { useTagChoices } from '@/features/tags/hooks/useTagChoices'
import { dropTyping, tagsOn, typingTag } from '@/features/tags/lib/tags'
import { IconTick, IconWarning, IconBell } from '@/shared/components/Icons'
import { useBackGuard } from '@/shared/hooks/useBackGuard'
import { useDialogFocus } from '@/shared/hooks/useDialogFocus'
import { useEscape } from '@/shared/hooks/useEscape'
import { useTable } from '@/shared/hooks/useTable'
import { leaveThen } from '@/shared/lib/backGuard'
import { currencyOfAccountName } from '@/shared/lib/money/fxContext'
import { fmt } from '@/shared/lib/money/money'
import Button from '@/shared/ui/Button'
import { cx } from '@/shared/ui/cx'
import IconButton from '@/shared/ui/IconButton'
import { EASE_SHEET, prefersReducedMotion } from '@/shared/ui/motion'
import { quietTaps } from '@/shared/ui/tapGuard'

import SmartLoggingSheet from './SmartLoggingSheet'
import ToLogSheet from './toLog/ToLogSheet'
import FadeText from './voice/FadeText'
import VoiceDisc from './voice/VoiceDisc'
import VoiceLight from './voice/VoiceLight'

import type { MatchVia } from '@/features/logging/lib/quickParse/parse'
import type { ToLog } from '@/features/logging/lib/toLog/entry'
import type { Hold } from '@/features/logging/lib/voice/talk'
import type { Account, Transaction } from '@/types'

/* Always a magnitude - this row never shows a sign - so it is fmt() of an
   absolute value, which produces the identical string.

   The currency is whichever account the parser resolved, since that is what
   the amount would be written in: "40 domain bdo dollar" is forty dollars. */
const money = (v: number | null | undefined, account: string | null | undefined) =>
  fmt(Math.abs(v ?? 0), currencyOfAccountName(account))

/** Breathing room between the text and the top of the keyboard. */
const KEYBOARD_GAP = 16

/** Window height, and where the keyboard's top edge is inside it. */
function readViewport() {
  if (typeof window === 'undefined') return { winH: 0, keyboardTop: 0 }
  const vv = window.visualViewport
  const winH = window.innerHeight
  return {
    winH,
    // offsetTop is how far the visual viewport has scrolled inside the layout
    // viewport. Adding it converts "height of the visible slice" into "where
    // that slice ends", which is what a fixed-position child needs.
    keyboardTop: vv ? vv.offsetTop + vv.height : winH,
  }
}

/**
 * How long the dissolve takes on the way out.
 *
 * Matches the duration-base on the shell below; the two have to agree or the
 * overlay either unmounts mid-fade or hangs visible after it has finished.
 * Zero when the reader has asked for less motion - waiting 200ms for an
 * animation that is not playing is just lag.
 */
const EXIT_MS = 200
/** And the list's, which is a sheet's (shared/ui/Sheet.tsx). */
const SHEET_EXIT_MS = 240
const exitDelay = () => (prefersReducedMotion() ? 0 : EXIT_MS)

const TYPE_COPY: Record<string, { verb: string; to: string }> = {
  expense: { verb: 'Expense', to: '/expense' },
  inflow: { verb: 'Income', to: '/inflow' },
  transfer: { verb: 'Transfer', to: '/transfer' },
}

/**
 * One thing the parser worked out, as a chip.
 *
 * Three tones, and the distinction is honesty rather than decoration:
 *
 *   accent  the direction, which is the one thing it is always sure of
 *   plain   FILLED - you said this. It is in the words you typed.
 *   guess   OUTLINED - it inferred this from your history or a merchant list.
 *
 * Once the parser started filling in the account from what you usually do, a
 * preview that rendered "GCash" identically whether you had typed it or not
 * was claiming more than it knew. Filled means yours; outlined means ours.
 *
 * The light-mode greys are slate-600, not the slate-400 they look like they
 * should be. Measured through the scrim against the net-worth card behind it,
 * slate-400 comes out at 2.0:1 and slate-500 at 3.7:1. Only slate-600 clears
 * 4.5:1 in the worst case.
 */
interface ChipProps {
  children?: React.ReactNode
  tone?: string
  title?: string
}

function Chip({ children, tone = 'plain', title }: ChipProps) {
  const TONES: Record<string, string> = {
    accent: 'bg-primary/[0.14] accent-ink',
    plain: 'bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.08] dark:text-slate-200',
    guess: 'border border-dashed border-slate-900/20 text-slate-600' + ' dark:border-white/25 dark:text-slate-300',
  }
  return (
    <span
      title={title}
      className={[
        'pointer-events-auto inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-12 font-medium',
        TONES[tone] ?? TONES.plain,
      ].join(' ')}
    >
      {children}
    </span>
  )
}

/** Plain English for where a field came from, on hover / long-press. */
function why(m: MatchVia | undefined) {
  if (!m) return undefined
  switch (m.via) {
    case 'name':
      return 'you typed this'
    case 'history':
      return `from your own history: "${m.value}"`
    case 'typo':
      return `you typed "${m.typed}" - taken as "${m.value}"`
    case 'merchant':
      return `"${m.value}" is a known merchant`
    case 'template':
      return `from your "${m.value}" template`
    default:
      return undefined
  }
}

/** Filled when you said it, outlined when the parser inferred it. */
const toneFor = (m: MatchVia | undefined) => (m?.via === 'name' ? 'plain' : 'guess')

/* Learned phrases are stored normalised - lowercase, punctuation stripped -
   because that is what matching needs. Showing one back in that form reads
   like a database dump, so it is capitalised on the way out. */
const titleCase = (s: string | null | undefined) => String(s ?? '').replace(/\b\w/g, c => c.toUpperCase())

/**
 * Two examples, built from THIS user's own accounts and merchants.
 *
 * The hint used to be hardcoded: Try "200 from maya savings to maya". On a
 * device with no Maya Savings account that is worse than no example at all -
 * "maya savings" falls back to matching "Maya", both sides of the transfer
 * agree, it is refused for being a transfer to itself, and you land on an
 * expense instead. An app should not suggest a sentence it cannot parse.
 *
 * So the accounts are whichever two you use most and the merchant is whatever
 * you have logged most often.
 */
export function examplesFor(
  transactions: Array<Partial<Transaction>> | null | undefined,
  accounts: Array<Partial<Account> | null | undefined> | null | undefined,
) {
  const rank = (pick: (t: Partial<Transaction>) => string | null | undefined) => {
    const n = new Map<string, number>()
    for (const t of transactions ?? []) {
      const v = pick(t)
      if (v) n.set(v, (n.get(v) ?? 0) + 1)
    }
    return [...n.entries()].sort((x, y) => y[1] - x[1]).map(([v]) => v)
  }
  const names = (accounts ?? []).map(a => a?.name).filter((n): n is string => !!n)
  const used = rank(t => t.account).filter(a => names.includes(a))
  const [from, to] = used.length >= 2 ? used : names
  const merchant = rank(t => t.description)[0]

  return {
    transfer: from && to ? `200 from ${from.toLowerCase()} to ${to.toLowerCase()}` : null,
    expense: merchant ? `150 ${merchant.toLowerCase()}` : null,
  }
}

/**
 * Hold the + and type a transaction.
 *
 * The screen dims to one question, because this is a single-purpose mode: you
 * are typing one line and then leaving. A sheet would keep the page behind it
 * legible and invite you to read it, which is the opposite of what a capture
 * surface wants.
 *
 * It does NOT save. It parses, shows you what it understood, and hands the
 * result to the normal expense/inflow/transfer page with the fields filled in.
 * Two reasons: the parser is confident about amounts and much less so about
 * categories, so a silent save would file things wrong and you would never
 * notice; and the existing pages already handle overdraw, duplicates,
 * installments and confirmation, none of which is worth reimplementing here.
 */
export interface QuickLogOverlayProps {
  onClose: () => void
  /** The finger still on the + that opened it: held on, it listens instead (hooks/useVoice.ts). */
  hold?: Hold | null
}

/** What was said, as things to log, and the words each came from. */
interface Said {
  entries: ToLog[]
  lines: ReadonlyMap<number, string>
}
const NOTHING_SAID: Said = { entries: [], lines: new Map() }

export default function QuickLogOverlay({ onClose, hold = null }: QuickLogOverlayProps) {
  const navigate = useNavigate()
  const [text, setText] = useState('')
  const [today] = useState(() => localDateStr(new Date()))
  const inputRef = useRef<HTMLInputElement>(null)

  const accounts = useTable('accounts', [])
  const categories = useTable('categories', [])
  const txAll = useTable('transactions', [])
  const recurring = useTable('recurring', [])
  const templates = useTable('templates', [])

  /**
   * Everything this user's own ledger can teach the parser: which category
   * each merchant belongs to, which account pays for it, and what it usually
   * costs.
   *
   * Recomputed only when the transaction COUNT changes, not on every
   * keystroke. It is a full pass over the table plus a fuzzy-token index, and
   * the answer cannot change while you are typing. On a nine-month ledger
   * that is the difference between building the index once and building it
   * once per character.
   */
  const knowledge = useMemo(
    () => learnLedger(txAll ?? []),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [txAll?.length],
  )

  const parsed = useMemo(
    () => quickParse(text, { accounts, categories, recurring, templates, knowledge }),
    [text, accounts, categories, recurring, templates, knowledge],
  )

  /* The tag being typed is offered from the ones there are, and the trip that
     is on is shown before it is saved with one: the add form puts it there. */
  const trips = useTable('trips')
  const typedTag = parsed.type === 'transfer' ? null : typingTag(text)
  const day = parsed.date ?? today
  const choices = useTagChoices(day, typedTag)
  const offered = choices.filter(c => c.tag !== typedTag && !parsed.tags.includes(c.tag)).slice(0, 3)
  const onTrip = useMemo(
    () => (parsed.type === 'expense' ? tagsOn(trips, day).filter(t => !parsed.tags.includes(t)) : []),
    [parsed, trips, day],
  )

  const examples = useMemo(() => examplesFor(txAll, accounts), [txAll, accounts])

  // ── Saying it instead ──
  const smart = useSmartLogging()
  const [said, setSaid] = useState<Said>(NOTHING_SAID)
  const voice = useVoice({
    hold,
    smart,
    onType: () => {
      inputRef.current?.focus({ preventScroll: true })
      // Again in a moment: a sheet that was over this gives the focus back to where it was.
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60)
    },
    onHeard: words => {
      const entries = readSpeech(words, { accounts, categories, recurring, templates, knowledge })
      // No amount anywhere in it: into the box, where it can be put right.
      if (!entries.some(e => e.amount || e.amounts)) {
        setText(words)
        return false
      }
      setSaid({ entries, lines: new Map(entries.map(e => [e.line, e.said])) })
      return true
    },
  })
  const { talk, hush } = voice
  const typing = talk.at === 'typing'
  /** Under a sheet. The page behind is that sheet's to blur, so all of this steps out of its way. */
  const covered = talk.at === 'asking' || talk.at === 'list'
  const byTap = 'by' in talk && talk.by === 'tap'
  const read = useSmartRead(said.entries, said.lines, smart.on && (talk.at === 'heard' || talk.at === 'list'))
  const [head, under] = wordsFor(talk, voice.left)

  /*
    Leaving takes 200ms, and the component has to stay mounted for it.

    AppLayout renders this on demand - `{quickOpen && <QuickLogOverlay/>}` -
    so calling onClose() unmounts the whole tree in the next frame and the app
    snaps back with no exit at all. The other sheets in this app solve it with
    an `open` prop and `if (!open && !closing) return null`; that is not
    available here, and it is not wanted either, because being mounted only
    while open is what gives the field a clean state every time.

    So the child holds the door instead: paint the closing state, then tell
    the parent once the fade has actually finished.
  */
  const [closing, setClosing] = useState(false)
  const exitTimer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => clearTimeout(exitTimer.current ?? undefined), [])

  const listed = talk.at === 'list'
  const dismiss = useCallback(() => {
    if (exitTimer.current) return // already on its way out
    hush()
    // The tick's second tap belongs to the tick, not the tab bar under it.
    quietTaps()
    setClosing(true)
    // The list leaves a little slower than the question does.
    exitTimer.current = setTimeout(onClose, listed ? SHEET_EXIT_MS : exitDelay())
  }, [onClose, hush, listed])
  // System Back closes it, as it closes a sheet (shared/lib/backGuard.ts).
  useBackGuard(true, () => {
    dismiss()
  })

  // Mounted only while open (AppLayout guards it), so the field starts empty
  // every time without a reset effect - which is what an `open` prop plus
  // `setText('')` on close was doing, at the cost of a setState inside an
  // effect body and one stale render of last time's text.
  const [startsTyping] = useState(typing)
  useEffect(() => {
    // Held: the box waits for the finger to lift.
    if (!startsTyping) return
    // A frame's delay, or iOS opens the keyboard before the overlay has
    // painted and the field jumps.
    const t = setTimeout(() => inputRef.current?.focus(), 80)
    return () => clearTimeout(t)
  }, [startsTyping])

  useEscape(dismiss, { target: 'document', enabled: !covered })
  const boxRef = useRef<HTMLDivElement>(null)
  useDialogFocus(boxRef, !covered, { focusIn: false })

  /*
    Where the visible slice of the screen actually is.

    A `fixed inset-0` overlay is laid out against the LAYOUT viewport, which
    the software keyboard does not shrink - so anything centred in it is
    centred behind the keyboard, the one place it cannot be seen. Sizing the
    box to visualViewport.height fixed the height and left a second, worse
    bug: on iOS the visual viewport also SCROLLS when the keyboard opens
    (offsetTop), and the box's top edge does not, so every child was drawn
    offsetTop pixels too high and the heading ended up behind the status bar.

    So read both numbers. `keyboardTop` is where the visible area ends in the
    same coordinates the overlay is positioned in, which is the only frame
    both halves below can agree in.

    Read in the initialiser rather than the effect body, because a setState
    during an effect is a cascading render and the lint rule is right.
  */
  const [vp, setVp] = useState(readViewport)
  useEffect(() => {
    const vv = window.visualViewport
    const onChange = () => setVp(readViewport())
    // scroll as well as resize: the keyboard opening is a resize, but iOS
    // nudging the page to reveal the caret is a scroll, and that moves the
    // visible area just as much.
    vv?.addEventListener('resize', onChange)
    vv?.addEventListener('scroll', onChange)
    window.addEventListener('orientationchange', onChange)
    return () => {
      vv?.removeEventListener('resize', onChange)
      vv?.removeEventListener('scroll', onChange)
      window.removeEventListener('orientationchange', onChange)
    }
  }, [])

  /*
    How tall the text block is, so it can be told whether it is in the way.

    ResizeObserver rather than a one-off measure: the block grows and shrinks
    as you type - a second chip wraps, a warning appears, the bill shortcut
    turns up - and each of those changes whether the keyboard covers it.
  */
  const contentRef = useRef<HTMLDivElement>(null)
  const [contentH, setContentH] = useState(0)
  useLayoutEffect(() => {
    const el = contentRef.current
    if (!el || typeof ResizeObserver === 'undefined') return
    // Fires once on observe, so there is no separate initial measurement.
    const ro = new ResizeObserver(([entry]) => setContentH(entry.contentRect.height))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const go = useCallback(() => {
    if (exitTimer.current) return // a second tap while it fades
    const dest = TYPE_COPY[parsed.type] ?? TYPE_COPY.expense
    // Router state, not a query string: the payload holds names with spaces
    // and it has no business being visible or shareable.
    // Navigate first, dissolve second. The destination is then revealed
    // THROUGH the fading scrim rather than after it, which is the difference
    // between a transition and two separate events.
    // Tags typed join the trip's own; with none typed, the form works the trip out by its date.
    const tags = parsed.tags.length ? [...parsed.tags, ...onTrip] : []
    navigate(dest.to, { state: { prefill: { ...parsed, tags } } })
    dismiss()
  }, [parsed, onTrip, navigate, dismiss])

  /* Straight to the bill's own page, which is where posting a charge lives. */
  const goBill = useCallback(() => {
    if (!parsed.recurringMatch || exitTimer.current) return
    navigate(`/recurring/${parsed.recurringMatch.id}`)
    dismiss()
  }, [parsed.recurringMatch, navigate, dismiss])

  const cat = (categories ?? []).find(c => c.name === parsed.category) ?? null
  const ready = parsed.amount != null
  const dest = TYPE_COPY[parsed.type] ?? TYPE_COPY.expense

  /*
    Where the text would sit if nothing were in its way, and by how much the
    keyboard is in its way. Both fall out to zero before the first
    measurement, which is the no-keyboard layout - so the first paint is
    already right and nothing jumps.
  */
  const keyboardInset = Math.max(0, vp.winH - vp.keyboardTop)
  const contentTop = (vp.winH - contentH) / 2
  const overlap = contentH ? contentTop + contentH - (vp.keyboardTop - KEYBOARD_GAP) : 0

  return (
    <>
      {/* design-ok: not a sheet. A full-screen gesture surface with its own
       enter and exit, positioned against the visual viewport rather than
       the layout viewport - see the note above; Sheet does not do that. */}
      <div
        ref={boxRef}
        role="dialog"
        aria-modal="true"
        aria-label="Quick log"
        aria-hidden={covered || undefined}
        className={cx(
          'fixed inset-0 transition-opacity duration-base ease-out',
          covered ? 'z-[110]' : 'z-[200]',
          closing || covered ? 'opacity-0 pointer-events-none' : 'opacity-100',
        )}
        style={{ touchAction: 'none' }}
      >
        {/*
        Dark, lightly blurred. The app behind survives as faint structure
        rather than as fog: at 40px of blur it became a milky nothing, which
        reads as a screen you have been taken TO. This reads as a surface
        pulled over the top, which is what it is. Nor so dark that nothing
        survives: on Lights out it was a plain black screen.

        Theme-aware because it has to be. The old version got away with white
        text in both themes only BECAUSE the scrim was heavy enough to turn a
        white page black underneath. Thin it and that stops being true, so
        every secondary colour was re-measured through the scrim.

        This is also the Cancel button. Tapping anywhere off the content
        closes, which is why there is no longer a row of screen spent on a
        word saying so.

        The shell stops taking pointer events the moment it starts leaving.
        Without that the scrim spends the 200ms of its own fade swallowing
        the first tap on the page underneath - which, after a navigation,
        is exactly when you are most likely to make one.
      */}
        <div
          className="sheet-overlay absolute inset-0
          bg-(--scrim-veil) backdrop-blur-[10px]"
          onClick={() => {
            if (!trailsHold(hold)) dismiss()
          }}
        />
        <VoiceLight on={talk.at === 'listening' && !talk.away} level={voice.level} />

        {/*
        Sized to the VISIBLE viewport and centred inside it, so the content
        sits in the middle of what you can actually see rather than the middle
        of a window whose bottom half the keyboard is covering.

        pointer-events-none, with the content turning them back on: that is
        what lets a tap on the empty space around the text fall through to the
        scrim and close.
      */}
        {/* quick-log, quick-log-go: inert hooks for the desktop, which centres
          this in a column (src/app/desktop/web.css). */}
        <div className="quick-in quick-log relative h-full pointer-events-none flex flex-col justify-center px-6">
          {/* pointer-events-none by default, with only the parts you actually
            touch turning them back on. Text is not one of those: the heading
            is full-width, so leaving it interactive made the whole horizontal
            band at heading height a dead zone where tapping did nothing. */}
          {/*
          Centred in the WINDOW, not in what the keyboard leaves - so opening
          the keyboard does not move the text at all, which is the whole point
          of measuring rather than re-centring. It only shifts if it would
          otherwise be covered, and then only by as much as the overlap, and
          never past the status bar: the CSS max() is there because
          env(safe-area-inset-top) cannot be read from JavaScript.
        */}
          <div
            ref={contentRef}
            className="pointer-events-none"
            style={
              overlap > 0
                ? {
                    transform:
                      `translateY(calc(-1 * min(${Math.round(overlap)}px, ` +
                      `max(0px, ${Math.round(contentTop)}px - env(safe-area-inset-top) - 16px))))`,
                    transition: `transform var(--dur-base) ${EASE_SHEET}`,
                  }
                : { transition: `transform var(--dur-base) ${EASE_SHEET}` }
            }
          >
            {/*
            A question, not a label.

            "QUICK LOG" in small caps told you which screen you were on, which
            you already knew - you held the button to get here. Asking instead
            does the one useful thing a prompt can do: it says what kind of
            answer is wanted in the same breath as inviting one.

            Deliberately neutral about direction. "What did you spend?" would
            be wrong for the inflows and transfers that are a quarter of this
            ledger.
          */}
            <h2
              className="text-28 leading-[1.25] font-medium tracking-[-0.01em]
            text-slate-900 dark:text-white"
            >
              <FadeText text={head} />
            </h2>
            {/* The same, for whoever cannot see it. Without the seconds, which would be read out one by one. */}
            <p role="status" className="sr-only">
              {typing ? '' : wordsFor(talk, Infinity).filter(Boolean).join('. ')}
            </p>

            {/*
            Left-aligned, and that is a bug fix rather than a preference.
            Centred, an EMPTY field puts the caret in the middle of the
            placeholder - the bar blinks between "jo" and "llibee" and reads
            as though the app has typed an entry you now have to clear.

            No rule underneath either. The line was announcing "this is a form
            field", which is the opposite of the intent.
          */}
            <div className="relative mt-3">
              <div className={cx('flex items-center gap-3 transition-opacity duration-base', !typing && 'opacity-0')}>
                <input
                  ref={inputRef}
                  tabIndex={typing ? undefined : -1}
                  value={text}
                  onChange={e => setText(e.target.value)}
                  onKeyDown={e => {
                    if (e.key === 'Enter' && ready) go()
                  }}
                  placeholder={examples.expense ?? '150 jollibee'}
                  inputMode="text"
                  enterKeyHint="go"
                  autoCapitalize="none"
                  autoCorrect="off"
                  spellCheck={false}
                  aria-label="Quick log"
                  className={cx(
                    typing && 'pointer-events-auto',
                    'flex-1 min-w-0 bg-transparent outline-none text-22 leading-snug font-normal',
                    'text-slate-700 dark:text-white/85 placeholder-slate-400 dark:placeholder-white/35',
                  )}
                />
                {/* Beside the box, and gone once there are words in it. */}
                {voice.possible && (
                  <IconButton
                    label="Say it instead"
                    variant="plain"
                    size="xl"
                    onClick={() => {
                      inputRef.current?.blur()
                      voice.tap()
                    }}
                    tabIndex={typing && !text ? undefined : -1}
                    aria-hidden={!typing || !!text}
                    className={cx(
                      // Its height is the box's own, so nothing moves for it.
                      '-my-2 bg-slate-900/[0.06] text-slate-700 dark:bg-white/[0.1] dark:text-white',
                      'transition-opacity duration-quick',
                      text ? 'opacity-0 pointer-events-none' : typing && 'pointer-events-auto',
                    )}
                  >
                    <Microphone01 size={20} strokeWidth={1.8} />
                  </IconButton>
                )}
              </div>
              {!typing && (
                <div
                  className={cx(
                    'absolute inset-x-0 top-0 text-22 leading-snug',
                    talk.at === 'heard' ? 'text-slate-700 dark:text-white/85' : 'text-slate-600 dark:text-white/60',
                  )}
                >
                  <FadeText text={under} className="line-clamp-5" />
                </div>
              )}
            </div>

            {/* What it understood. Deliberately shows the TYPE first: getting an
              expense when you meant a transfer is the one mistake that is
              annoying to undo. */}
            <div className="relative mt-6">
              {!typing && talk.at !== 'heard' && (byTap || talk.at === 'reading') && (
                <Button
                  size="xs"
                  variant="secondary"
                  className={cx(
                    'pointer-events-auto absolute top-0 left-0 px-4 animate-[fadeIn_var(--dur-base)_var(--ease-out)_both]',
                    // Reading takes a second or two. Cancel is for when it takes longer.
                    talk.at === 'reading' && '[animation-delay:1.5s]',
                  )}
                  onClick={voice.cancel}
                >
                  Cancel
                </Button>
              )}
              <div
                aria-hidden={!typing}
                className={cx(
                  'min-h-[64px] flex flex-wrap items-start justify-start gap-2 transition-opacity duration-base',
                  !typing && 'opacity-0',
                )}
              >
                {talk.at === 'typing' && talk.trouble && !text.trim() ? (
                  <p role="alert" className="text-13 leading-relaxed text-pretty text-slate-700 dark:text-white/75">
                    {talk.trouble}
                  </p>
                ) : !text.trim() ? (
                  <p className="text-13 leading-relaxed text-slate-600 dark:text-white/50">
                    {/* The placeholder already shows the expense example. */}
                    {examples.transfer && <>Or &ldquo;{examples.transfer}&rdquo;</>}
                  </p>
                ) : (
                  <>
                    <Chip tone="accent">{dest.verb}</Chip>
                    {parsed.amount != null && <Chip>{money(parsed.amount, parsed.account)}</Chip>}
                    {parsed.type === 'transfer' ? (
                      <>
                        {parsed.fromAccount && <Chip>from {parsed.fromAccount}</Chip>}
                        {parsed.toAccount && <Chip>to {parsed.toAccount}</Chip>}
                        {parsed.fee != null && <Chip>{money(parsed.fee, parsed.account)} fee</Chip>}
                      </>
                    ) : (
                      <>
                        {parsed.category && (
                          <Chip tone={toneFor(parsed.matched.category)} title={why(parsed.matched.category)}>
                            <CategoryGlyph cat={cat} size={13} color={false} />
                            {parsed.category}
                          </Chip>
                        )}
                        {parsed.account && (
                          <Chip tone={toneFor(parsed.matched.account)} title={why(parsed.matched.account)}>
                            {parsed.account}
                          </Chip>
                        )}
                      </>
                    )}
                    {parsed.matched.date && <Chip>{parsed.matched.date}</Chip>}
                    {parsed.description && !parsed.category && <Chip>{parsed.description}</Chip>}
                    {parsed.tags.map(t => (
                      <Chip key={t}>#{t}</Chip>
                    ))}
                    {/* In the row, where the word being typed is, so nothing moves for them. */}
                    {typing &&
                      offered.map(c => (
                        <button
                          key={c.tag}
                          type="button"
                          // Kept from taking the caret, which would shut the keyboard.
                          onPointerDown={e => e.preventDefault()}
                          onClick={() => {
                            setText(`${dropTyping(text)} #${c.tag} `.trimStart())
                            inputRef.current?.focus({ preventScroll: true })
                          }}
                          className="press press-chip relative before:absolute before:-inset-x-1 before:-inset-y-2.5"
                        >
                          <Chip tone="accent">#{c.tag}</Chip>
                        </button>
                      ))}
                    {onTrip.map(t => (
                      <Chip key={t} tone="guess" title="its dates are on">
                        #{t}
                      </Chip>
                    ))}
                  </>
                )}
              </div>
            </div>

            {/* The honest bit: say what is still missing rather than presenting
              a filled-looking form that is not. */}
            {text.trim() && !ready && (
              <p className="flex items-center gap-1.5 text-12 text-amber-800 dark:text-amber-300/80">
                <IconWarning size={13} /> Needs an amount
              </p>
            )}
            {ready && !parsed.category && parsed.type === 'expense' && !parsed.transferIssue && (
              <p className="text-12 text-slate-600 dark:text-white/50">No category matched</p>
            )}

            {/* It ALMOST parsed as a transfer. Falling through to an expense in
              silence is how money ends up moving the wrong way: the form looks
              filled in, and the single field that is wrong is the costly one. */}
            {parsed.transferIssue && (
              <p className="flex items-start gap-1.5 text-12 text-amber-800 dark:text-amber-300/80">
                <span className="mt-[2px] shrink-0">
                  <IconWarning size={13} />
                </span>
                {parsed.transferIssue.reason === 'same-account'
                  ? `Both sides read as ${parsed.transferIssue.account}. A transfer needs two different accounts`
                  : `No account called “${parsed.transferIssue.typed}”. Logging this as an expense`}
              </p>
            )}

            {/* Your usual amount for this merchant, when what you typed is
              nowhere near it. A hint, never a block: the parser has no idea
              whether today's Grab really was nine thousand pesos. It exists
              for the dropped or duplicated zero, which is cheap to catch here
              and expensive to find in a statement three weeks on. */}
            {parsed.amountFlag && (
              <p className="flex items-center gap-1.5 text-12 text-amber-800 dark:text-amber-300/80">
                <IconWarning size={13} />
                {parsed.amountFlag.direction === 'high' ? 'Much more' : 'Much less'}
                {' than your usual '}
                {titleCase(parsed.amountFlag.phrase)} ({money(parsed.amountFlag.median, parsed.account)})
              </p>
            )}

            {/* You already have a bill by this name.

              Offered rather than substituted: "549 netflix" might be the
              monthly charge, or a gift card bought at a counter. Only you know
              which, so both routes stay one tap away and the plain one keeps
              the confirm button.

              It matters because posting the bill is not the same as logging an
              expense - it advances nextDate and stamps recurringId, which is
              what makes the bill's history real. Log it by hand and the bill
              sits there looking unpaid. */}
            {parsed.recurringMatch && (
              <button
                onClick={goBill}
                className="pointer-events-auto mt-3 inline-flex items-center gap-2 px-3.5 py-2 rounded-full
                text-13 font-medium
                text-slate-700 bg-slate-900/[0.05] border border-slate-900/10
                dark:text-white/85 dark:bg-white/[0.08] dark:border-white/15
                press"
              >
                <IconBell size={13} />
                Post the {parsed.recurringMatch.name} bill instead
              </button>
            )}
          </div>

          {/*
          Confirm, as a disc in the bottom-right corner.

          A full-width bar under the text was the wrong shape for this. It is
          the last thing in a reading order nobody reads, and on a phone it
          sits where the thumb is not. Bottom-right is the one place a right
          thumb reaches without regripping, and because it is anchored to the
          VISIBLE viewport it floats just above the keyboard rather than
          behind it.

          Kept visible while disabled rather than hidden, so the target does
          not appear under a thumb already on its way down.

          This is the half that DOES follow the keyboard. It is anchored to
          the bottom of the window, so the keyboard's height is added to its
          offset to keep it sitting just above the keys.
        */}
          <button
            onClick={go}
            disabled={!ready}
            aria-label={`Review ${dest.verb.toLowerCase()}`}
            aria-hidden={!typing}
            style={{ bottom: `calc(${Math.round(keyboardInset)}px + 1.5rem)` }}
            className={cx(
              'quick-log-go absolute right-6 w-14 h-14 rounded-full bg-primary text-on-primary',
              'flex items-center justify-center shadow-[0_8px_28px_-8px_rgba(0,0,0,0.55)] press press-chip',
              typing ? 'pointer-events-auto disabled:opacity-40 disabled:shadow-none' : 'pointer-events-none opacity-0',
            )}
          >
            <IconTick size={22} />
          </button>
        </div>

        <VoiceDisc
          at={hold}
          shown={talk.at === 'holding' || talk.at === 'listening' || (talk.at === 'starting' && !talk.prompt)}
          on={talk.at === 'listening'}
          away={talk.at === 'listening' && talk.away}
          onDone={talk.at === 'listening' && byTap ? voice.done : null}
        />
      </div>

      <SmartLoggingSheet
        open={talk.at === 'asking' && !closing}
        onClose={() => {
          // Letting go of the + is not an answer.
          if (trailsHold(hold)) return
          // Not asked again by a long hold. The microphone still does.
          if (smart.signedIn && !smart.on) void smart.set(false)
          voice.cancel()
        }}
        onTurnOn={() => {
          void smart.set(true)
          voice.carryOn()
        }}
        signedIn={smart.signedIn}
        onSignIn={() => {
          leaveThen(() => navigate('/settings/sync'))
          dismiss()
        }}
      />
      <ToLogSheet
        open={talk.at === 'list' && !closing}
        onClose={dismiss}
        title={`${read.entries.length} to log`}
        spoken
        intro={
          <p className="-mt-1 mb-1 text-13 leading-relaxed text-pretty text-slate-500 dark:text-slate-400">
            You said “{talk.at === 'list' ? talk.words : ''}”
          </p>
        }
        after={
          read.trouble && read.trouble !== 'off' && read.reading.size === 0 ? (
            <p role="status" className="pt-3 pb-1 text-center text-balance text-13 text-slate-500 dark:text-slate-400">
              {smartTrouble(read.trouble)}.
            </p>
          ) : null
        }
        entries={read.entries}
        reading={read.reading}
        days={[today]}
        day={today}
      />
    </>
  )
}
