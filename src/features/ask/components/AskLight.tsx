import { useEffect, useRef } from 'react'

import { cx } from '@/shared/ui/cx'

import type { Mood } from './LiveWallet'
import type { RefObject } from 'react'

export interface AskLightProps {
  mood: Mood
  /** Nothing said yet: the light is higher. */
  hero: boolean
  loud?: RefObject<number>
}

/**
 * Blue light at the foot of Ask Spendr: low while you read, up with your
 * voice, side to side while it thinks. The one place in the app with a light
 * of its own (DESIGN.md), and the wallet's blue whatever the accent is.
 *
 * Only transforms and opacity move, so the blur is drawn once
 * (index.css .ask-light).
 */
export default function AskLight({ mood, hero, loud }: AskLightProps) {
  const box = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const el = box.current
    if (mood !== 'listen' || !loud || !el) return
    let frame = 0
    let level = 0
    const step = () => {
      const want = loud.current ?? 0
      // Up at once, down slowly, as a voice reads.
      level += (want - level) * (want > level ? 0.4 : 0.1)
      el.style.setProperty('--loud', level.toFixed(3))
      frame = requestAnimationFrame(step)
    }
    frame = requestAnimationFrame(step)
    return () => {
      cancelAnimationFrame(frame)
      el.style.removeProperty('--loud')
    }
  }, [mood, loud])
  return (
    <div
      ref={box}
      aria-hidden="true"
      className={cx(
        'ask-light',
        hero && 'is-hero',
        mood === 'think' && 'is-thinking',
        mood === 'listen' && 'is-listening',
      )}
    >
      <span />
      <span />
      <span />
      <span />
    </div>
  )
}
