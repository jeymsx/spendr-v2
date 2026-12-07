import { useCountUp } from '@/features/recap/hooks/useCountUp'
import { useYearTone } from '@/features/recap/hooks/useYearTone'
import { heroSize } from '@/features/recap/lib/year/yearSlideKit'

import { Beat, Later } from './Beats'

import type { ReactNode } from 'react'

interface KickerProps {
  children: ReactNode
}

/** A short line over what follows. */
export function Kicker({ children }: KickerProps) {
  const { key } = useYearTone()
  return (
    <Beat>
      <p className="text-22 font-semibold tracking-tight" style={{ color: key }}>
        {children}
      </p>
    </Beat>
  )
}

interface HeadlineProps {
  children: ReactNode
}

/** The slide's sentence: one size on every slide. */
export function Headline({ children }: HeadlineProps) {
  const { key } = useYearTone()
  return (
    <Beat>
      <p className="text-34 font-semibold leading-[1.08] tracking-tighter text-balance" style={{ color: key }}>
        {children}
      </p>
    </Beat>
  )
}

interface HeroProps {
  text: string
}

/** A big figure that stands still. */
export function Hero({ text }: HeroProps) {
  const { key } = useYearTone()
  return (
    <Beat>
      <p
        className={`${heroSize(text)} font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums`}
        style={{ color: key }}
      >
        {text}
      </p>
    </Beat>
  )
}

interface CountHeroProps {
  to: number
  format: (v: number) => string
}

/**
 * The slide's one big number, counting up from zero in whole steps. The
 * slide's time waits for it (StoryShell's wait). Reduce motion shows the
 * number as it ends.
 */
export function CountHero({ to, format }: CountHeroProps) {
  const { key } = useYearTone()
  const { ref, reduce } = useCountUp(to, format)
  const end = format(to)
  return (
    <Beat>
      <p
        ref={ref}
        className={`${heroSize(end)} font-semibold leading-[0.9] tracking-[-0.05em] tabular-nums`}
        style={{ color: key }}
        aria-label={end}
      >
        {format(reduce ? to : 0)}
      </p>
    </Beat>
  )
}

interface BodyProps {
  children: ReactNode
  after?: number
}

/** Words. */
export function Body({ children, after }: BodyProps) {
  const { key } = useYearTone()
  const p = (
    <p className="text-17 leading-snug max-w-[320px] font-medium text-pretty" style={{ color: key }}>
      {children}
    </p>
  )
  return after != null ? <Later after={after}>{p}</Later> : <Beat>{p}</Beat>
}

interface TProps {
  children: ReactNode
}

/** A figure inside words, heavier. */
export function T({ children }: TProps) {
  return <b className="font-semibold">{children}</b>
}

interface CaptionProps {
  children: ReactNode
  after?: number
}

/** A small, quieter line. */
export function Caption({ children, after }: CaptionProps) {
  const { key } = useYearTone()
  const p = (
    <p className="text-13 font-semibold text-pretty" style={{ color: key, opacity: 0.75 }}>
      {children}
    </p>
  )
  return after != null ? <Later after={after}>{p}</Later> : <Beat>{p}</Beat>
}
