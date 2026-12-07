import { AnimatePresence, MotionConfig, animate, motion, useIsPresent, useMotionValue } from 'motion/react'
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'

import { EXIT, SLIDE_MS, SPRING, TAP_MS, TAP_SLOP } from '@/features/recap/lib/theme'
import { EASE_OUT as EASE_RISE } from '@/features/recap/lib/year/yearSlideKit'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'
import { useScrollLock } from '@/shared/hooks/useScrollLock'
import { keepTabInside } from '@/shared/ui/focus'
import { EASE_EXIT_ARR, EASE_OUT_ARR } from '@/shared/ui/motion'

import { LogoChip } from './Art'
import { CardTexture, SlideContext } from './Parts'

import type { SlideContextValue } from './Parts'
import type { Transition, Variants } from 'motion/react'
import type { ReactNode, PointerEvent } from 'react'

/**
 * A Wrapped, as a story: full screen, one slide at a time, moving on by
 * itself - the way a story is on Instagram. The monthly Wrapped
 * (RecapStory.tsx) and the yearly one (year/YearStory.tsx) are both this,
 * with their own slides, colours and picture to share.
 *
 * ── What is on screen ──
 *
 * Each slide's own background fills the screen edge to edge and cross-fades
 * into the next. Over it: the progress bars and the story's name at the top,
 * the slide in the middle, and a share icon in the foot's corner. On a tablet
 * or a desktop the story is a phone-width column on its own backdrop, as a
 * story is.
 *
 * ── How it is driven ──
 *
 *   tap the right of the screen   next      tap the left    back
 *   swipe left or right           the same  drag down       close
 *   hold the screen or a chart    pause
 *   arrow keys, Escape            the same from a keyboard; Space pauses
 *
 * Autoplay also stops for the pause button, while the tab is hidden, while
 * the share sheet is open, and on the last slide, which waits for you.
 * Touching a chart gives its slide its full time again. Reduced motion keeps
 * every slide and every figure; slides change without moving, and nothing
 * loops.
 *
 * ── Out of the page, into the body ──
 *
 * Rendered through a portal. Inside the app's scroller it inherited two
 * things it must not have: the page's enter animation, whose transform made
 * the story's `fixed` box the size of the page for its first 220ms, and the
 * scroller's pull-to-sync, which every drag-to-close set off.
 *
 * ── Per frame, nothing re-renders ──
 *
 * The progress bar and the drag-down are motion values written straight to
 * the DOM, so a finger dragging the story or the clock ticking never renders
 * the slide underneath again.
 */

const SWIPE = 48
const CLOSE_DRAG = 90

/** Space and Enter belong to a focused control, not to the story. */
const OWNS_KEYS = 'button, a[href], input, select, textarea'

/** The room the header and the foot take, and so where the slide sits between them. */
const TOP = 'calc(max(10px, env(safe-area-inset-top)) + 60px)'
const BOTTOM = 'calc(max(16px, env(safe-area-inset-bottom)) + 64px)'

/* The swap's two timings, shared by the slide and by its reduced-motion
   dissolve, so the two cannot drift apart. */
const ARRIVE: Transition = { duration: 0.34, ease: EASE_OUT_ARR }
const DEPART: Transition = { duration: 0.18, ease: EASE_EXIT_ARR }

/** The slide leaves a little the way the story is going, and the next arrives from the other side. */
const SWAP: Variants = {
  enter: (d: number) => ({ opacity: 0, x: d >= 0 ? 28 : -28, filter: 'blur(8px)' }),
  shown: { opacity: 1, x: 0, filter: 'blur(0px)', transition: ARRIVE },
  leave: (d: number) => ({
    opacity: 0,
    x: d >= 0 ? -28 : 28,
    filter: 'blur(8px)',
    transition: DEPART,
  }),
}

/* With reduced motion, the same swap as a plain dissolve. MotionConfig
   already stops the sideways step, but it leaves filters alone, and the
   blur is movement of its own. */
const FADE: Variants = {
  enter: { opacity: 0 },
  shown: { opacity: 1, transition: ARRIVE },
  leave: { opacity: 0, transition: DEPART },
}

export interface StoryBackdropProps {
  background: string
}

/**
 * The story's own screen, empty: shown while the story loads, so the step
 * from Home or Insights to the story never passes through the bare app.
 */
export function StoryBackdrop({ background }: StoryBackdropProps) {
  return createPortal(
    // design-ok: the story's own full-screen backdrop, not a sheet.
    <div className="fixed inset-0 z-[500]" style={{ background }} aria-hidden="true" />,
    document.body,
  )
}

interface FaceProps {
  dir: number
  reduce: boolean
  children: ReactNode
}

/**
 * The slide on screen. A slide on its way out is still in the page until its
 * exit finishes, so it asks whether it is present, and once it is not it is
 * hidden from a screen reader - which would otherwise read two slides at
 * once - closed to taps, and no longer marked as the current slide.
 */
function Face({ dir, reduce, children }: FaceProps) {
  const present = useIsPresent()
  return (
    <motion.div
      className="absolute inset-0"
      style={{ containerType: 'size', pointerEvents: present ? undefined : 'none' }}
      custom={dir}
      variants={reduce ? FADE : SWAP}
      initial="enter"
      animate="shown"
      exit="leave"
      data-current-slide={present ? '' : undefined}
      aria-hidden={present ? undefined : true}
    >
      {children}
    </motion.div>
  )
}

export interface StoryShellProps {
  ids: string[]
  names: Record<string, string>
  title: string
  titleNote?: string
  chromeName?: string
  backdrop: string
  backgrounds: string[]
  texture?: boolean
  renderUnderlay?: (id: string, index: number) => ReactNode
  slideContext: (index: number) => Pick<SlideContextValue, 'pal' | 'tone' | 'currency'>
  renderSlide: (id: string) => ReactNode
  renderShare: (p: { open: boolean; onClose: () => void; id: string; index: number }) => ReactNode
  shareLabel?: string
  shareLastLabel?: string
  shareOnLast?: boolean
  hold?: boolean
  slideMs?: (index: number) => number
  shareDelay?: number
  hint?: { key: string; text: string }
  headerExtra?: ReactNode
  onState?: (state: { index: number; still: boolean }) => void
  onClose: () => void
}

/**
 * @param props.ids  the slides, in order
 * @param props.names  what each slide is, for a screen reader
 * @param props.title  "November Wrapped", "Wrapped"
 * @param props.titleNote  beside it, quieter: the year
 * @param props.chromeName  what the pause and close buttons say they act on
 * @param props.backdrop  behind the story on a wide screen
 * @param props.backgrounds  each slide's own, by place
 * @param props.texture  the card's grain and light over each background
 * @param props.renderUnderlay  drawn once under every slide and kept across them - the year's moving field
 * @param props.slideContext  what SlideContext holds for a slide, besides hold and tapAt
 * @param props.shareLabel  the share button's name on every slide but the last
 * @param props.shareLastLabel  and on the last
 * @param props.shareOnLast  false: the last slide has a share button of its own
 * @param props.hold  held still from outside: a sheet of the story's own is open
 * @param props.slideMs  how long each slide stays, by place; 0 waits for you. SLIDE_MS for all without it
 * @param props.shareDelay  ms after a slide opens before its share button comes in; 0 has it there throughout
 * @param props.hint  a line shown once per person on the first slide, until they move on
 * @param props.headerExtra  a control of the story's own beside pause - the year's sound switch
 * @param props.onState  where the story is, and whether someone is holding it or has left the tab
 */
export default function StoryShell({
  ids,
  names,
  title,
  titleNote = '',
  chromeName = 'Wrapped',
  backdrop,
  backgrounds,
  texture = true,
  renderUnderlay,
  slideContext,
  renderSlide,
  renderShare,
  shareLabel = 'Share this slide',
  shareLastLabel = 'Share your Wrapped',
  shareOnLast = true,
  hold: heldOutside = false,
  slideMs,
  shareDelay = 0,
  hint,
  headerExtra,
  onState,
  onClose,
}: StoryShellProps) {
  // The phone's Reduce Motion or Spendr's own switch - Motion's hook only knows the phone.
  const reduce = useReduceMotion()

  /* Where the story is, and which way it last moved - a slide leaves the way
     the story is going. */
  const [nav, setNav] = useState({ index: 0, dir: 1 })
  const at = Math.min(nav.index, ids.length - 1)
  const id = ids[at]
  const isLast = at === ids.length - 1

  // ── Opening and closing ──
  const dialogRef = useRef<HTMLDivElement>(null)
  const y = useMotionValue(0)
  const opacity = useMotionValue(0)
  useEffect(() => {
    const controls = animate(opacity, 1, { duration: 0.2 })
    return () => controls.stop()
  }, [opacity])

  /* Out the way it came, then gone - quicker than it arrived, and only once:
     a second tap on Done, or Escape during a drag, must not start a second
     exit. And a story that unmounts mid-exit - the back button, pressed
     during it - must not then navigate back a second time. */
  const closing = useRef(false)
  const mounted = useRef(true)
  // Set in the effect, not only cleared: React mounts twice in development.
  useEffect(() => {
    mounted.current = true
    return () => {
      mounted.current = false
    }
  }, [])
  const dismiss = useCallback(() => {
    if (closing.current) return
    closing.current = true
    if (reduce) {
      onClose()
      return
    }
    animate(y, y.get() + 64, EXIT)
    animate(opacity, 0, EXIT).then(() => {
      if (mounted.current) onClose()
    })
  }, [onClose, opacity, reduce, y])

  useScrollLock(true)

  /* Focus in on open, as Sheet does: a screen reader should land in the
     story, and a keyboard should not tab through the page behind it. */
  useEffect(() => {
    const before = document.activeElement as HTMLElement | null
    dialogRef.current?.focus({ preventScroll: true })
    return () => before?.focus?.({ preventScroll: true })
  }, [])

  // ── Moving between slides ──
  const progress = useMotionValue(0)
  const next = useCallback(
    () => setNav(n => (n.index >= ids.length - 1 ? n : { index: n.index + 1, dir: 1 })),
    [ids.length],
  )
  const prev = useCallback(() => setNav(n => (n.index <= 0 ? n : { index: n.index - 1, dir: -1 })), [])
  // Before paint, so a new slide's bar never shows the last one's full width.
  useLayoutEffect(() => {
    progress.set(isLast ? 1 : 0)
  }, [at, isLast, progress])

  // ── Holding still ──
  const [fingerDown, setFingerDown] = useState(false)
  const [userPaused, setUserPaused] = useState(false)
  const [sharing, setSharing] = useState(false)
  /* A chart hold belongs to the slide it started on. Kept with the slide's
     index, so a hold whose finger never lifted - the slide changed under it
     - cannot freeze every slide after it. */
  const [held, setHeld] = useState({ at: -1, on: false })
  const chartHeld = held.on && held.at === at
  const [hidden, setHidden] = useState(() => document.visibilityState === 'hidden')
  useEffect(() => {
    const onVis = () => setHidden(document.visibilityState === 'hidden')
    document.addEventListener('visibilitychange', onVis)
    return () => document.removeEventListener('visibilitychange', onVis)
  }, [])
  /* A slide may ask the clock to wait: a count still running, a card not yet
     turned over. Kept by slide, so a slide on its way out letting go cannot
     release the one that has just come in. */
  const [waits, setWaits] = useState(() => new Set())
  const ms = slideMs ? slideMs(at) : SLIDE_MS
  // Told to the owner on every change: the year's music follows the slide and the hold.
  const still = fingerDown || userPaused || hidden
  const stateRef = useRef(onState)
  useEffect(() => {
    stateRef.current = onState
  })
  useEffect(() => {
    stateRef.current?.({ index: at, still })
  }, [at, still])
  const paused =
    fingerDown || chartHeld || userPaused || hidden || isLast || sharing || heldOutside || waits.has(at) || ms <= 0

  const hold = useCallback(
    (on: boolean) => {
      setHeld({ at, on })
      // Let go of a chart, and its slide starts its time again.
      if (!on) progress.set(0)
    },
    [at, progress],
  )

  // ── Autoplay: the progress bar is the clock ──
  useEffect(() => {
    if (paused) return
    let raf = 0
    let last = performance.now()
    const step = (now: number) => {
      const p = progress.get() + (now - last) / ms
      last = now
      if (p >= 1) {
        progress.set(1)
        next()
        return
      }
      progress.set(p)
      raf = requestAnimationFrame(step)
    }
    raf = requestAnimationFrame(step)
    return () => cancelAnimationFrame(raf)
  }, [paused, at, next, progress, ms])

  // ── Keyboard ──
  /* On the capture phase, and stopped there: while the story is open it is
     the only thing on screen, so its keys are its own - a sheet left open
     underneath it must not close on the same Escape, or trap the same Tab.
     Except its own share sheet, which is above it and has keys of its own. */
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (sharing || heldOutside) return
      // Under the app lock the keys are the lock's: Space must reach its button.
      if (document.documentElement.classList.contains('app-locked')) return
      // Alt+Left is the browser's own Back; leave every chord alone.
      if (e.altKey || e.ctrlKey || e.metaKey) return
      const onControl = !!(e.target as HTMLElement).closest?.(OWNS_KEYS)
      let handled = true
      if (e.key === 'ArrowRight') next()
      else if (e.key === 'ArrowLeft') prev()
      else if (e.key === 'Escape') dismiss()
      else if (e.key === ' ' && !onControl) setUserPaused(p => !p)
      else if (e.key === 'Tab') {
        keepTabInside(e, dialogRef.current)
        e.stopPropagation()
        return
      } else handled = false
      if (handled) {
        e.preventDefault()
        e.stopPropagation()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [next, prev, dismiss, sharing, heldOutside])

  // ── Touch: tap, hold, swipe, drag down ──
  /* One finger at a time: a second one landing mid-hold is ignored rather
     than taken for a new tap. The pointer is captured, so a drag that ends
     off the stage - or off the window, with a mouse - still ends here. The
     story only starts to follow the finger down once it has moved further
     than a tap may, so a still hold does not jiggle it. */
  const down = useRef<{ id: number; t: number; x: number; y: number } | null>(null)
  const stageRef = useRef<HTMLElement>(null)
  const settle = () => (reduce ? y.set(0) : animate(y, 0, SPRING))
  /* Where a tap goes: the left of the stage back, the rest on. The charts
     call this too - a quick, still tap on one is the same tap as anywhere
     else, and only a hold or a drag is theirs (charts.tsx). */
  const tapAt = useCallback(
    (clientX: number) => {
      const box = stageRef.current?.getBoundingClientRect()
      if (!box) return
      if (clientX < box.left + box.width * 0.3) prev()
      else next()
    },
    [next, prev],
  )
  const onPointerDown = (e: PointerEvent<HTMLElement>) => {
    if (down.current || closing.current) return
    if ((e.target as HTMLElement).closest('[data-interactive]')) return
    e.currentTarget.setPointerCapture?.(e.pointerId)
    down.current = { id: e.pointerId, t: performance.now(), x: e.clientX, y: e.clientY }
    setFingerDown(true)
  }
  const onPointerMove = (e: PointerEvent) => {
    const start = down.current
    if (start?.id !== e.pointerId) return
    const dy = e.clientY - start.y
    // Down, and more down than across: that is the close, and it follows.
    if (Math.abs(dy) > Math.abs(e.clientX - start.x)) y.set(Math.max(0, dy - TAP_SLOP))
  }
  const onPointerUp = (e: PointerEvent<HTMLElement>) => {
    const start = down.current
    if (start?.id !== e.pointerId) return
    down.current = null
    setFingerDown(false)
    const dx = e.clientX - start.x,
      dy = e.clientY - start.y
    if (dy > CLOSE_DRAG && Math.abs(dy) > Math.abs(dx)) {
      dismiss()
      return
    }
    settle()
    if (Math.abs(dx) > SWIPE && Math.abs(dx) > Math.abs(dy) * 1.2) {
      if (dx < 0) next()
      else prev()
      return
    }
    const quick = performance.now() - start.t < TAP_MS
    if (quick && Math.abs(dx) < TAP_SLOP && Math.abs(dy) < TAP_SLOP) tapAt(e.clientX)
  }
  const onPointerCancel = (e: PointerEvent) => {
    if (down.current?.id !== e.pointerId) return
    down.current = null
    setFingerDown(false)
    settle()
  }

  // One context per slide, made once: a fresh object per render would render
  // the slide again on every tap and hold.
  const share = useCallback(() => setSharing(true), [])
  const contexts = useMemo(
    () =>
      ids.map((_, i) => ({
        ...slideContext(i),
        hold,
        tapAt,
        share,
        wait: (on: boolean) =>
          setWaits(s => {
            if (s.has(i) === on) return s
            const n = new Set(s)
            if (on) n.add(i)
            else n.delete(i)
            return n
          }),
      })),
    [ids, slideContext, hold, tapAt, share],
  )

  // ── The first-time hint ──
  /* Shown once per person, on the first slide, a moment after it opens; gone
     for good the first time they move on. */
  const [hintOn, setHintOn] = useState(false)
  useEffect(() => {
    if (!hint) return
    let seen
    try {
      seen = localStorage.getItem(hint.key) === '1'
    } catch {
      /* private mode: show it */ seen = false
    }
    if (seen || at !== 0) {
      setHintOn(false)
      return
    }
    const id = setTimeout(() => setHintOn(true), 1600)
    return () => clearTimeout(id)
  }, [hint, at])
  useEffect(() => {
    if (!hint || at === 0) return
    try {
      localStorage.setItem(hint.key, '1')
    } catch {
      /* nothing to keep it in */
    }
  }, [hint, at])

  /** A button on the colour: the story's own chrome. */
  const chrome =
    'w-10 h-10 rounded-full flex items-center justify-center text-white hover:bg-white/15 active:scale-95 transition-[transform,background-color]'
  /* Beside the story on a computer: next and back for a mouse, which has no
     swipe. Only where the screen is wide enough to have room either side. */
  const side =
    'absolute top-1/2 -translate-y-1/2 z-10 hidden sm:flex w-12 h-12 rounded-full items-center justify-center text-white bg-white/10 hover:bg-white/20 transition-[background-color,opacity] disabled:opacity-0'

  return createPortal(
    <MotionConfig reducedMotion={reduce ? 'always' : 'never'}>
      {/* design-ok: a full-screen story, not a sheet. It owns the whole
          viewport and a drag-down close; Sheet's docked panel, handle and
          scrim are the opposite of that. */}
      <div
        className="fixed inset-0 z-[500]"
        style={{ background: backdrop, touchAction: 'none', overscrollBehavior: 'none' }}
      >
        {/* Out of the Tab order: the story keeps Tab inside itself, and its
            own Previous and Next buttons are there for a keyboard. */}
        <button
          type="button"
          tabIndex={-1}
          aria-label="Previous slide"
          onClick={prev}
          disabled={at === 0}
          className={side}
          style={{ left: 'calc(50% - 220px - 72px)' }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M15 5l-7 7 7 7" />
          </svg>
        </button>
        <button
          type="button"
          tabIndex={-1}
          aria-label="Next slide"
          onClick={next}
          disabled={isLast}
          className={side}
          style={{ left: 'calc(50% + 220px + 24px)' }}
        >
          <svg
            width="22"
            height="22"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M9 5l7 7-7 7" />
          </svg>
        </button>
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-modal="true"
          aria-label={title}
          tabIndex={-1}
          className="absolute inset-0 mx-auto w-full max-w-[440px] overflow-hidden select-none outline-none sm:top-4 sm:bottom-4 sm:rounded-[28px]"
          style={{ y, opacity }}
        >
          {/* The slide's colour, full bleed. The next fades in over the last,
              which stays until it is covered, so no frame shows the
              backdrop between them. */}
          {renderUnderlay?.(id, at)}
          <AnimatePresence initial={false}>
            <motion.div
              key={id}
              className="absolute inset-0"
              style={{ background: backgrounds[at] }}
              initial={{ opacity: 0 }}
              animate={{ opacity: 1, zIndex: 1 }}
              exit={{ opacity: 0, zIndex: 0, transition: { duration: 0.01, delay: 0.45 } }}
              transition={{ duration: 0.45, ease: EASE_OUT_ARR }}
              aria-hidden="true"
            >
              {texture && <CardTexture />}
            </motion.div>
          </AnimatePresence>

          <header
            className="absolute inset-x-0 top-0 z-20 px-4"
            style={{ paddingTop: 'max(10px, env(safe-area-inset-top))' }}
          >
            <div className="flex gap-1" aria-hidden="true">
              {ids.map((sid, i) => (
                <span key={sid} className="flex-1 h-[3px] rounded-full overflow-hidden bg-white/30">
                  <motion.span
                    className="block h-full bg-white origin-left"
                    style={{ scaleX: i < at ? 1 : i === at ? progress : 0 }}
                  />
                </span>
              ))}
            </div>
            <div className="mt-3 h-11 flex items-center gap-2.5">
              <LogoChip size={30} />
              <p className="flex-1 min-w-0 truncate text-15 font-semibold text-white">
                {title} {titleNote && <span className="font-medium text-white/80">{titleNote}</span>}
              </p>
              {headerExtra}
              {!isLast && (
                <button
                  type="button"
                  onClick={() => setUserPaused(p => !p)}
                  aria-label={userPaused ? `Play ${chromeName}` : `Pause ${chromeName}`}
                  aria-pressed={userPaused}
                  className={chrome}
                >
                  <svg
                    width="20"
                    height="20"
                    viewBox="0 0 24 24"
                    fill="currentColor"
                    stroke="currentColor"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    aria-hidden="true"
                  >
                    {userPaused ? <path d="M8 5.5v13l10.5-6.5z" /> : <path fill="none" d="M9 6v12M15 6v12" />}
                  </svg>
                </button>
              )}
              <button
                type="button"
                onClick={dismiss}
                aria-label={`Close ${chromeName}`}
                className={`${chrome} -mr-1.5`}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  aria-hidden="true"
                >
                  <path d="M6 6l12 12M18 6 6 18" />
                </svg>
              </button>
            </div>
          </header>

          <main
            ref={stageRef}
            className="absolute inset-x-0 z-10"
            style={{ top: TOP, bottom: BOTTOM }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onPointerCancel={onPointerCancel}
          >
            <AnimatePresence initial={false} custom={nav.dir}>
              <Face key={id} dir={nav.dir} reduce={reduce}>
                <SlideContext.Provider value={contexts[at]}>{renderSlide(id)}</SlideContext.Provider>
              </Face>
            </AnimatePresence>
          </main>

          {/* For a keyboard and a screen reader, the taps have buttons too:
              out of sight until one is focused. */}
          <div className="absolute left-3 top-1/2 z-30 flex flex-col gap-2">
            <button
              type="button"
              onClick={prev}
              disabled={at === 0}
              className="sr-only focus:not-sr-only focus:px-3 focus:py-2 focus:rounded-full focus:bg-white focus:text-slate-900 focus:text-13 focus:font-semibold"
            >
              Previous slide
            </button>
            <button
              type="button"
              onClick={next}
              disabled={isLast}
              className="sr-only focus:not-sr-only focus:px-3 focus:py-2 focus:rounded-full focus:bg-white focus:text-slate-900 focus:text-13 focus:font-semibold"
            >
              Next slide
            </button>
          </div>

          {/* Share is a quiet round icon in the corner, on the same glass as
              Done: a white pill under every slide read as part of the slide. */}
          <footer
            className="absolute inset-x-0 bottom-0 z-20 px-5 flex items-center justify-end gap-3"
            style={{ paddingBottom: 'max(16px, env(safe-area-inset-bottom))' }}
          >
            {isLast && (
              <button
                type="button"
                onClick={dismiss}
                className="flex-1 h-12 rounded-full text-15 font-semibold text-white bg-white/20 active:scale-[0.98] transition-transform"
              >
                Done
              </button>
            )}
            {/* With a delay, share comes in once the slide has been read,
                rather than sitting under every slide from its first frame. */}
            {(!isLast || shareOnLast) && (
              <motion.button
                key={shareDelay > 0 && !isLast ? `share-${at}` : 'share'}
                type="button"
                onClick={() => setSharing(true)}
                aria-label={isLast ? shareLastLabel : shareLabel}
                className="flex-none w-12 h-12 rounded-full flex items-center justify-center text-white bg-white/20 hover:bg-white/30 active:scale-95 transition-[transform,background-color]"
                initial={shareDelay > 0 && !isLast ? { opacity: 0, scale: 0.8 } : false}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: shareDelay / 1000, duration: 0.6, ease: EASE_RISE }}
              >
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path d="M12 15V4M8 8l4-4 4 4M6 12H5a1 1 0 0 0-1 1v6a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-6a1 1 0 0 0-1-1h-1" />
                </svg>
              </motion.button>
            )}
          </footer>

          <AnimatePresence>
            {hintOn && at === 0 && (
              <motion.p
                key="hint"
                className="pointer-events-none absolute inset-x-0 z-20 mx-auto w-fit rounded-full px-4 py-2 text-13 font-semibold text-white"
                style={{
                  bottom: 'calc(max(16px, env(safe-area-inset-bottom)) + 72px)',
                  background: 'rgba(0,0,0,0.73)',
                }}
                initial={{ opacity: 0, y: 8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.4, ease: EASE_RISE }}
              >
                {hint?.text}
              </motion.p>
            )}
          </AnimatePresence>

          {renderShare({ open: sharing, onClose: () => setSharing(false), id, index: at })}

          <p className="sr-only" aria-live="polite">
            Slide {at + 1} of {ids.length}: {names[id] ?? ''}
            {userPaused ? ', paused' : ''}
          </p>
        </motion.div>
      </div>
    </MotionConfig>,
    document.body,
  )
}
