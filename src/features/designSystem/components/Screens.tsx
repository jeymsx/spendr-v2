import { useCallback, useEffect, useMemo, useRef, useState } from 'react'

import { LOOKS, SCREEN_GROUPS, screenOn, shotName } from '@/features/designSystem/lib/screens'
import { useBackGuard } from '@/shared/hooks/useBackGuard'
import { useDialogFocus } from '@/shared/hooks/useDialogFocus'
import { useScrollLock } from '@/shared/hooks/useScrollLock'
import { cx } from '@/shared/ui/cx'
import SectionHeading from '@/shared/ui/SectionHeading'
import Segmented from '@/shared/ui/Segmented'

import { Lead } from './Kit'

import type { LookKey, Screen, ScreenOn } from '@/features/designSystem/lib/screens'

/* Every picture's address, by name. The pictures are fetched one by one as
   they scroll into view, and are left out of what an install downloads
   (vite.config.ts). */
const SHOTS = Object.fromEntries(
  Object.entries(
    import.meta.glob<string>('/src/assets/gallery/*.webp', { eager: true, query: '?url', import: 'default' }),
  ).map(([path, url]) => [path.slice(path.lastIndexOf('/') + 1, -'.webp'.length), url]),
)

const ONS: Array<{ value: ScreenOn; label: string }> = [
  { value: 'phone', label: 'Phone' },
  { value: 'web', label: 'Computer' },
]
const SIZE: Record<ScreenOn, { width: number; height: number }> = {
  phone: { width: 393, height: 852 },
  web: { width: 1440, height: 900 },
}

/**
 * What Spendr looks like: every screen, on the phone and the computer, in
 * every look. Taken by dev/qa/gallery.mjs from the sample data, so nobody's
 * own money is in them.
 */
export default function Screens() {
  const [on, setOn] = useState<ScreenOn>(() => (document.documentElement.classList.contains('web') ? 'web' : 'phone'))
  const [look, setLook] = useState<LookKey>('light')
  const [open, setOpen] = useState<Screen | null>(null)
  const groups = useMemo(
    () => SCREEN_GROUPS.map(g => ({ ...g, screens: g.screens.filter(s => screenOn(s, on)) })),
    [on],
  )
  const shown = useMemo(() => groups.flatMap(g => g.screens), [groups])
  const step = useCallback(
    (by: number) =>
      setOpen(was => {
        const at = was ? shown.indexOf(was) : -1
        return at < 0 ? was : shown[(at + by + shown.length) % shown.length]
      }),
    [shown],
  )

  return (
    <>
      <Lead>
        Every screen, with sample data. A screen added to the app without a picture here fails the tests, and the
        pictures are taken again with npm run gallery.
      </Lead>
      <div className="mx-5 mb-8 flex flex-col gap-3">
        <Segmented label="Layout" options={ONS} value={on} onChange={setOn} />
        <Segmented
          label="Look"
          options={LOOKS.map(l => ({ value: l.key, label: l.label }))}
          value={look}
          onChange={setLook}
        />
      </div>
      {groups.map(g => (
        <section key={g.label} className="mb-9">
          <SectionHeading>{g.label}</SectionHeading>
          <ul
            className={cx(
              'mx-5 grid gap-x-3 gap-y-5',
              on === 'phone' ? 'grid-cols-2 sm:grid-cols-4' : 'sm:grid-cols-2',
            )}
          >
            {g.screens.map(s => (
              <li key={s.slug}>
                <button type="button" onClick={() => setOpen(s)} className="press block w-full text-left">
                  <Shot screen={s} on={on} look={look} className="rounded-2xl" />
                  <span className="mt-2 block truncate text-13 font-semibold text-slate-700 dark:text-slate-200">
                    {s.title}
                  </span>
                </button>
              </li>
            ))}
          </ul>
        </section>
      ))}
      {open && <Viewer screen={open} on={on} look={look} onClose={() => setOpen(null)} onStep={step} />}
    </>
  )
}

interface ShotProps {
  screen: Screen
  on: ScreenOn
  look: LookKey
  className?: string
}

/** One picture, in a box that is its shape before it has loaded. */
function Shot({ screen, on, look, className }: ShotProps) {
  const src = SHOTS[shotName(screen, on, look)]
  const { width, height } = SIZE[on]
  return (
    <span
      className={cx(
        'block overflow-hidden border border-slate-200 bg-slate-100 dark:border-white/10 dark:bg-white/[0.04]',
        className,
      )}
      style={{ aspectRatio: `${width} / ${height}` }}
    >
      {src && (
        <img
          src={src}
          width={width}
          height={height}
          alt=""
          loading="lazy"
          decoding="async"
          className="block w-full h-full object-cover object-top"
        />
      )}
    </span>
  )
}

interface ViewerProps extends ShotProps {
  onClose: () => void
  onStep: (by: number) => void
}

/** One screen, as large as it fits. The arrow keys go through the rest. */
function Viewer({ screen, on, look, onClose, onStep }: ViewerProps) {
  const box = useRef<HTMLDivElement>(null)
  useDialogFocus(box, true)
  useScrollLock(true)
  useBackGuard(true, onClose)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose()
      else if (e.key === 'ArrowRight') onStep(1)
      else if (e.key === 'ArrowLeft') onStep(-1)
      else return
      e.preventDefault()
      e.stopPropagation()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose, onStep])
  const { width, height } = SIZE[on]
  return (
    /* design-ok: a lightbox, not a sheet: a picture on its own, and a press anywhere closes it. */
    <div
      ref={box}
      tabIndex={-1}
      role="dialog"
      aria-modal="true"
      aria-label={screen.title}
      className="lightbox fixed inset-0 z-[200] outline-none flex flex-col items-center justify-center gap-4 p-5 bg-(--scrim-photo)"
      onClick={onClose}
    >
      <p className="text-14 font-semibold text-white">{screen.title}</p>
      <div style={{ width: `min(100%, calc((100dvh - 9rem) * ${width / height}))` }}>
        <Shot screen={screen} on={on} look={look} className="rounded-3xl" />
      </div>
    </div>
  )
}
