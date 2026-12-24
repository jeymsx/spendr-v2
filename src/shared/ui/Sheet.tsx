import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react'

import FadeScroller from '@/shared/components/FadeScroller'
import { useBackGuard } from '@/shared/hooks/useBackGuard'
import { useKeyboardInset } from '@/shared/hooks/useKeyboardInset'
import { useScrollLock } from '@/shared/hooks/useScrollLock'

import Button from './Button'
import { cx } from './cx'
import { keepTabInside } from './focus'
import { quietTaps } from './tapGuard'
import { useSheetDrag } from './useSheetDrag'

/**
 * The bottom sheet, once, instead of 28 times.
 *
 * ── What the 28 copies disagreed about ──
 *
 * Every sheet in this app was assembled by hand from the same parts: a fixed
 * full-screen root, a `.sheet-overlay` scrim, a `.sheet-panel` that slides up,
 * a grab handle, a `closing` flag and a 240ms timeout to let the exit
 * animation play. Counted across the app before this component existed:
 *
 *   role="dialog"        1 of 19 files
 *   Escape closes        9 of 19
 *   scroll locked       11 of 19
 *   floats when it fits  1 of 19
 *   grab handle         24 of 28 panels
 *   scrim             40% / 45% / 50% / 55% / 60% black
 *
 * None of that is a set of decisions. A screen reader announced one of
 * nineteen dialogs as a dialog and the rest as anonymous divs; Escape worked
 * on about half. So this owns all of it, and a sheet cannot be written
 * without it any more.
 *
 * ── The class names are a contract with the desktop layer ──
 *
 * `index.css` restyles `.sheet-panel` into a centred modal under `html.web`,
 * which is how one implementation of each sheet serves both layouts. So this
 * keeps emitting `sheet-overlay`, `sheet-panel` and `sheet-panel-exit`, and
 * keeps the handle as a `w-10 h-1` element, because the desktop rules hide it
 * by that selector. Renaming any of them silently breaks desktop.
 *
 * For the same reason the geometry lives in `.sheet-float` / `.sheet-dock`
 * rather than in a style attribute - see the note above those rules.
 *
 * ── Anatomy ──
 *
 *   handle
 *   title      (optional; what aria-labelledby points at)
 *   children   (the body: scrolls, with FadeScroller's feathered edges)
 *   footer     (optional; pinned, so actions cannot scroll out of reach)
 *
 * The body is a FadeScroller because a plain overflow-y-auto clips content on
 * a dead straight line, and a half-row sliced in two under a header reads as
 * broken rather than as continuing. Its mask resolves to nothing when the
 * content fits, so a short sheet pays nothing for it.
 *
 * ── open is the only source of truth ──
 *
 * The old pattern had every sheet keep its own `closing` flag and call
 * `onClose` 240ms later, so each one routed its Cancel button through a local
 * `close()` helper. Here the parent sets `open` to false; this keeps
 * rendering for the length of the exit animation and then stops. Cancel calls
 * `onClose` like anything else does.
 */

/** Matches .sheet-panel-exit's 0.24s. */
const EXIT_MS = 240

/**
 * Every sheet currently on screen, innermost last.
 *
 * Sheets stack: the account form opens the card designer, the transaction
 * sheet opens a category picker, and both are mounted at once as siblings.
 * Each one binds its key handler to `document`, so without this ONE Escape
 * reached every open sheet and closed them all - dismissing the colour picker
 * threw away the account form behind it, edits and all. Tab was worse: each
 * trap saw focus outside its own panel and yanked it back, so two traps
 * fought over every press and focus never advanced past the inner sheet's
 * first control.
 *
 * A module-level array rather than context: a sheet does not need to know
 * about its ancestors, only whether it is the one on top.
 */
const openSheets: object[] = []

/* The same numbers as .sheet-float: 56px of page left showing above the card
   and a 12px gap below it. They have to agree with that rule, because this is
   what decides whether the rule is used. */
const FLOAT_TOP_MIN = 56
const FLOAT_GAP = 12

export interface SheetProps {
  open: boolean
  onClose?: () => void
  title?: React.ReactNode
  titleAction?: React.ReactNode
  ariaLabel?: string | null
  footer?: React.ReactNode
  handle?: boolean
  dismissible?: boolean
  unsaved?: boolean | 'typed'
  onBack?: (() => void) | null
  z?: number
  initialFocus?: React.RefObject<HTMLElement | null> | null
  maxHeight?: string | null
  surface?: string
  className?: string
  bodyClassName?: string
  children?: React.ReactNode
}

/** What the sheet draws, kept so the exit can show the last of it. */
interface SheetContents {
  children: React.ReactNode
  title: React.ReactNode
  titleAction: React.ReactNode
  footer: React.ReactNode
}

type SheetPhase = 'open' | 'exiting' | 'closed'

export default function Sheet({
  open,
  onClose,
  /** Heading text. Also the sheet's accessible name, via aria-labelledby. */
  title = null,
  /**
   * A control on the title's right - a Delete, a Cancel out of a sub-mode.
   * A separate slot rather than part of `title` so the heading element holds
   * text only: put a button inside the h3 and its label becomes part of the
   * dialog's accessible name.
   */
  titleAction = null,
  /** When there is no visible title, name the dialog for screen readers. */
  ariaLabel = null,
  /** Pinned under the body - a row of actions that must stay reachable. */
  footer = null,
  /** The grab handle. `html.web` hides it on desktop either way. */
  handle = true,
  /**
   * Whether the scrim and Escape can dismiss it. False while a save is in
   * flight: a sheet that is writing a transaction must not vanish from
   * underneath the write.
   */
  dismissible = true,
  /**
   * A form with input that is not saved yet. Dismissing it - the scrim, a
   * drag, Escape, system Back - asks "Discard changes?" first, the way an
   * iPhone sheet with unsaved changes resists being swiped away. Its own
   * Cancel still just cancels: that button says what it does.
   *
   * 'typed' works it out: anything typed into the sheet since it opened.
   * What a form loads when it opens is not typing, so an edit sheet asks
   * only once something in it has been changed by hand.
   */
  unsaved = false,
  /**
   * A step back inside the sheet - a confirmation back to what it confirms,
   * an edit back to the details - for Escape and system Back, as the step's
   * own Cancel does. Tapping outside or dragging it away still closes it.
   */
  onBack = null,
  /**
   * Stacking order. A prop rather than a constant because it is real
   * information: a confirmation opened from a picker has to sit above it.
   */
  z = 100,
  /**
   * A ref to focus when the sheet opens, instead of the panel.
   *
   * The default is the panel itself, on purpose: focusing a field opens the
   * keyboard, which is the wrong thing to do to someone who only meant to
   * read. But a sheet that exists to take one number - the debt amount, a
   * payment - wants the keyboard immediately, and losing that made those two
   * forms feel broken after the migration.
   */
  initialFocus = null,
  /**
   * A height this sheet insists on - '52dvh' for the account picker, which
   * wants five rows and half of the sixth showing whatever the screen.
   *
   * Setting it also docks the sheet: a panel with a height of its own is one
   * that means to scroll, and a scrolling card standing off the bottom edge
   * is the case the float/dock rule exists to avoid.
   */
  maxHeight = null,
  /**
   * The panel's own background, for a sheet whose contents are cards.
   *
   * The account sorter is a white card list; on Sheet's white panel it went
   * white-on-white in light mode with only a hairline between them. It had
   * its own recessed surface before the migration, and this is how it keeps
   * it. Replaces the default rather than adding to it - two `bg-` utilities
   * in one class list is decided by stylesheet order, not by which came
   * last.
   */
  surface = 'bg-panel',
  className = '',
  bodyClassName = '',
  children,
}: SheetProps) {
  /* 'open' | 'exiting' | 'closed', and it has to be a phase rather than a
     boolean `closing` flag.

     With a flag the exit never played: `open` goes false, the component
     re-renders BEFORE any effect runs, the render sees open false and closing
     false and returns null, and by the time the effect fires there is no
     panel left to animate. Starting at 'open' and only letting the effect
     move it to 'exiting' means that first render still draws the panel, so
     there is something on screen for the animation to happen to. The test
     for this is the one that caught it. */
  const [phase, setPhase] = useState<SheetPhase>(open ? 'open' : 'closed')
  // "Discard changes?", open over an unsaved sheet that someone tried to dismiss.
  const [asking, setAsking] = useState(false)
  const [typed, setTyped] = useState(false)
  const isUnsaved = unsaved === 'typed' ? typed : !!unsaved
  const [docked, setDocked] = useState(false)
  const panelRef = useRef<HTMLDivElement>(null)
  const overlayRef = useRef<HTMLDivElement>(null)
  const restoreRef = useRef<(Element & Partial<Pick<HTMLElement, 'focus'>>) | null>(null)
  /* Identity in `openSheets`. A ref rather than a value, so the key handler
     closes over something stable. */
  const stackToken = useRef<object>({})
  const titleId = useId()
  /* The last contents seen while open, and the copy shown while closing. See
     the note where `shown` is worked out. */
  const liveRef = useRef<SheetContents | null>(null)
  const [frozen, setFrozen] = useState<SheetContents | null>(null)

  /* A sheet with a height of its own never floats - see the prop's note. */
  const isDocked = docked || !!maxHeight
  /* From `open` and not from the phase, which is a frame behind it: a sheet
     closed while it was still rising rose for one more frame first. */
  const closing = !open && phase !== 'closed'
  useScrollLock(open || closing)

  /* Where the screen actually ends once the keyboard is over it. Hooks run
     unconditionally, above the early return below - this one is cheap when
     no keyboard is open, and a hook behind a condition is a changed hook
     count and a hard React error rather than a glitch. */
  const kb = useKeyboardInset()
  const keyboardOpen = kb.open

  /* Drag down to dismiss - see useSheetDrag. Anywhere on a floating sheet,
     because a floating sheet is one whose contents fit; only by the grab zone
     on a docked one, whose body scrolls. The keyboard turns the anywhere off:
     it shrinks the screen under the sheet, and a form that fitted a moment
     ago may now need to scroll to reach its next field. */
  const dragAll = !isDocked && !keyboardOpen
  /* Every way of dismissing it, in one place: straight to onClose, or - with
     unsaved input - to the question first. */
  const attemptClose = () => {
    if (!dismissible) return
    if (isUnsaved) setAsking(true)
    else onClose?.()
  }
  useSheetDrag({
    panelRef,
    overlayRef,
    enabled: open && phase === 'open',
    dismissible: dismissible && !isUnsaved,
    dragAll,
    onDismiss: onClose,
    // Held back from leaving, it springs home and asks instead.
    onAttempt: dismissible && isUnsaved ? () => setAsking(true) : undefined,
  })

  /* System Back closes it - or, unsaved, asks (shared/lib/backGuard.ts). A sheet
     that is saving stays put, and keeps answering Back. */
  useBackGuard(open, () => {
    if (!dismissible) return 'stay'
    if (onBack) {
      onBack()
      return 'stay'
    }
    if (isUnsaved) {
      setAsking(true)
      return 'stay'
    }
    onClose?.()
  })

  /* A second tap on the button that closed it must not land on what the
     sheet was covering (ui/tapGuard.ts). */
  const wasOpen = useRef(open)
  useEffect(() => {
    if (wasOpen.current && !open) quietTaps()
    wasOpen.current = open
  }, [open])

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (!open) setAsking(false)
    else setTyped(false)
  }, [open])

  useEffect(() => {
    if (open) {
      /* The rule is right in general and wrong here: an enter/exit animation
         is a phase that has to change when the prop does, and there is no
         render-time value to derive it from - the whole point is that the
         panel outlives `open` by 240ms. */
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setPhase('open')
      return
    }
    // A sheet that was never opened has nothing to animate away.
    setPhase(prev => (prev === 'closed' ? 'closed' : 'exiting'))
    const t = setTimeout(() => setPhase('closed'), EXIT_MS)
    return () => clearTimeout(t)
  }, [open])

  /**
   * Float or dock, by measurement.
   *
   * The panel is a flex column with the scrolling body inside it, so the
   * panel's own scrollHeight is useless here - the overflow belongs to the
   * child. The natural height is the chrome (handle, title, footer) plus what
   * the body would like to be: (panelClient - bodyClient) + bodyScroll.
   *
   * One-way, float to dock, and never back while the sheet is open. Docking
   * makes the panel 24px wider, which lets text re-wrap shorter, which can
   * take it back under the threshold - and then it floats, re-wraps taller,
   * and docks again. A latch cannot oscillate.
   */
  useLayoutEffect(() => {
    if (!open) {
      // Cleared so the next open measures fresh rather than inheriting the
      // last sheet's verdict through the latch below.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      setDocked(false)
      return
    }
    const el = panelRef.current
    const body = el?.querySelector<HTMLElement>('[data-sheet-body]')
    if (!el || !body) return
    const natural = el.clientHeight - body.clientHeight + body.scrollHeight
    const room = window.innerHeight - FLOAT_TOP_MIN - FLOAT_GAP
    setDocked(prev => prev || natural > room)
  }, [open, children, footer, titleAction])

  /* Focus in on open, and back where it came from on close. Without this a
     screen reader stays parked on the button that opened the sheet and a
     keyboard tabs through the page behind it. */
  useEffect(() => {
    if (!open) return
    restoreRef.current = document.activeElement
    /* The panel itself, not its first field: focusing an input opens the
       keyboard on a phone, which is the wrong thing to do to someone who
       only meant to read the sheet. `initialFocus` is the opt-out, for a
       sheet that exists to take one number. */
    const target = initialFocus?.current ?? panelRef.current
    target?.focus({ preventScroll: true })
    return () => {
      const back = restoreRef.current
      if (back && typeof back.focus === 'function') back.focus({ preventScroll: true })
    }
  }, [open, initialFocus])

  /* Kept current while the sheet is open. A ref written in an effect, never
     during render. */
  useEffect(() => {
    if (open) liveRef.current = { children, title, titleAction, footer }
  })

  /* Taken at the moment of closing, in a LAYOUT effect so the copy is in
     state before the browser paints - a passive effect would let one frame of
     the caller's cleared content through, which is the flicker this exists to
     stop. */
  useLayoutEffect(() => {
    if (open) return
    setFrozen(liveRef.current)
  }, [open])

  /* Join the stack while open, leave on close - and leave in the cleanup, so
     an unmount mid-animation cannot strand an entry and silence every sheet
     under it. */
  useEffect(() => {
    if (!open) return
    const token = stackToken.current
    openSheets.push(token)
    return () => {
      const i = openSheets.indexOf(token)
      if (i !== -1) openSheets.splice(i, 1)
    }
  }, [open])

  useEffect(() => {
    if (!open) return
    const onKey = (e: KeyboardEvent) => {
      // Only the innermost sheet answers. See openSheets.
      if (openSheets.length && openSheets[openSheets.length - 1] !== stackToken.current) return
      if (e.key === 'Escape') {
        if (dismissible) {
          e.preventDefault()
          if (onBack) onBack()
          else attemptClose()
        }
        return
      }
      // Keep Tab inside the dialog. The page behind is already inert to a
      // pointer; it should be inert to a keyboard too.
      keepTabInside(e, panelRef.current)
    }
    document.addEventListener('keydown', onKey)
    return () => document.removeEventListener('keydown', onKey)
  }, [open, dismissible, onClose, isUnsaved, onBack]) // eslint-disable-line react-hooks/exhaustive-deps

  /* Freeze the contents for the length of the exit.

     Sheet keeps rendering for 240ms after `open` goes false, which is what
     lets the panel slide away - but the caller has usually cleared the record
     it was showing in the same breath. Three migrations hit this at once: an
     account form retitled itself "New account" on the way out, a photo
     cropper swapped the photo for its empty state mid-slide, and a delete
     confirmation read "Permanently delete ?".

     So while exiting, show the last contents we had rather than the new ones.
     React elements are immutable descriptors, so holding the previous tree is
     safe, and it is exactly what was on screen when the close started.

     The copy lives in STATE rather than in a ref read during render: a ref
     read at render time taints every value derived from it as far as the
     compiler is concerned, and it is right to - the render would not re-run
     when the ref changed. The ref here is only ever written and read inside
     effects. */
  const live: SheetContents = { children, title, titleAction, footer }
  const shown = open ? live : (frozen ?? live)

  if (!open && phase === 'closed') return null

  /* Docked, the panel is flush with the bottom of the screen, so the last
     thing in it has to clear the home indicator itself. Floating, the panel
     already stands that far off the edge and adding it again reads as a hole
     under the buttons. */
  /* 24px docked, which is what every hand-rolled panel used before the
     migration - 20px quietly shaved 4px off the bottom of all of them. */
  const bottomPad = isDocked ? 'pb-[max(24px,env(safe-area-inset-bottom))]' : 'pb-5'

  /* The container is sized to the VISIBLE screen while a keyboard is up, not
     to the layout viewport - which iOS does not shrink, so `inset-0` alone
     puts the panel's bottom edge behind the keyboard and lets iOS drag the
     whole thing upward to compensate. See shared/hooks/useKeyboardInset.ts.

     On the container, never on the panel. `html.web .sheet-panel` sets the
     desktop modal's geometry as a class, and an inline style on the panel
     beats any stylesheet - the note in index.css is about the two commits
     that spent proving it. The panel is absolute inside this box, so moving
     the box moves the panel with nothing overridden.

     Nothing is written at all unless a keyboard is actually open, so desktop
     and every browser without visualViewport render exactly the markup they
     rendered before. */
  return (
    <div
      className="fixed inset-0"
      data-leaving={closing ? '' : undefined}
      style={keyboardOpen ? { zIndex: z, top: kb.top, height: kb.height, bottom: 'auto' } : { zIndex: z }}
    >
      {/* The scrim fades out with the panel. It used to hold at full
          strength for the whole exit and vanish in one frame when the sheet
          unmounted - the page behind snapped from dimmed and blurred to
          sharp just as the panel finished leaving. */}
      <div
        ref={overlayRef}
        className={cx('sheet-overlay absolute inset-0 bg-(--scrim) backdrop-blur-sm', closing && 'sheet-overlay-out')}
        onClick={dismissible && !closing ? attemptClose : undefined}
      />

      <div
        ref={panelRef}
        style={maxHeight ? ({ '--sheet-max': maxHeight } as React.CSSProperties) : undefined}
        role="dialog"
        aria-modal="true"
        aria-labelledby={shown.title ? titleId : undefined}
        aria-label={!shown.title && ariaLabel ? ariaLabel : undefined}
        tabIndex={-1}
        onInput={unsaved === 'typed' && !typed ? () => setTyped(true) : undefined}
        className={cx(
          closing ? 'sheet-panel-exit' : 'sheet-panel',
          isDocked ? 'sheet-dock' : 'sheet-float',
          dragAll && 'sheet-drag-all',
          'absolute flex flex-col outline-none',
          surface,
          isDocked
            ? 'border-t border-slate-100 dark:border-white/[0.07]'
            : 'border border-slate-100 dark:border-white/[0.07] shadow-[0_18px_50px_rgba(0,0,0,0.22)]',
          className,
        )}
      >
        {/* The grab zone: handle and title, full width, where a drag can
            start on any sheet - see useSheetDrag. */}
        {(handle || shown.title) && (
          <div data-sheet-grab="" className="sheet-grab shrink-0">
            {handle && (
              /* w-10 h-1 exactly: html.web hides the handle by that selector. */
              <div className="w-10 h-1 rounded-full bg-slate-200 dark:bg-white/10 mx-auto mt-4 mb-3 shrink-0" />
            )}

            {shown.title && (
              <div className="sheet-head shrink-0 flex items-center justify-between gap-3 px-5 pb-3">
                <h3 id={titleId} className="text-17 font-semibold text-slate-900 dark:text-white">
                  {shown.title}
                </h3>
                {shown.titleAction}
                {/* A close button for a computer, where a modal has one at
                    its corner; display: none on a phone (index.css), which
                    closes by a swipe, the scrim or Back.
                    design-ok: press-missing. Only a mouse reaches it, and
                    it answers with the hover in index.css. */}
                {!shown.titleAction && dismissible && (
                  <button type="button" className="sheet-close" aria-label="Close" onClick={attemptClose}>
                    <svg
                      width="16"
                      height="16"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      aria-hidden="true"
                    >
                      <path d="M18 6 6 18M6 6l12 12" />
                    </svg>
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        <FadeScroller
          data-sheet-body=""
          className={cx('flex-1 min-h-0 px-5', !shown.footer && bottomPad, bodyClassName)}
        >
          {shown.children}
        </FadeScroller>

        {shown.footer && <div className={cx('sheet-foot shrink-0 px-5 pt-3', bottomPad)}>{shown.footer}</div>}
      </div>

      {unsaved && (
        <DiscardSheet
          open={open && asking}
          z={z + 20}
          onKeep={() => setAsking(false)}
          onDiscard={() => {
            setAsking(false)
            onClose?.()
          }}
        />
      )}
    </div>
  )
}

/**
 * "Discard changes?" - asked before a form's unsaved input is thrown away:
 * by its Back button, the edge swipe, system Back, or dismissing a sheet form
 * (`unsaved` above, shared/hooks/useBackGuard.ts). Here rather than in a file of its
 * own so Sheet can use it without the two importing each other.
 *
 * Keep editing is the safe answer and the easy one; Back, Escape and the scrim
 * give it too.
 */
export interface DiscardSheetProps {
  open: boolean
  onKeep: () => void
  onDiscard: () => void
  z?: number
}

export function DiscardSheet({ open, onKeep, onDiscard, z = 120 }: DiscardSheetProps) {
  return (
    <Sheet
      open={open}
      onClose={onKeep}
      z={z}
      ariaLabel="Discard changes?"
      footer={
        <div className="flex flex-col gap-2.5">
          <Button variant="danger" size="lg" block onClick={onDiscard}>
            Discard
          </Button>
          <Button variant="secondary" size="lg" block onClick={onKeep}>
            Keep editing
          </Button>
        </div>
      }
    >
      <div className="text-center pt-1 pb-2">
        <h3 className="text-base font-semibold text-slate-800 dark:text-white">Discard changes?</h3>
        <p className="mt-1.5 text-13 text-slate-500 dark:text-slate-400">What you entered will be lost.</p>
      </div>
    </Sheet>
  )
}
