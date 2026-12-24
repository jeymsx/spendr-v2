import { useEffect, useRef } from 'react'

import WalletFace, { EYES } from '@/shared/components/WalletFace'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'

import type { RefObject } from 'react'

/**
 * What the wallet is doing, and so where it looks:
 * `read` follows what is being typed, `think` looks about with its card
 * coming up, `listen` opens its eyes wider and lifts the card with your
 * voice, `glad` smiles.
 */
export type Mood = 'rest' | 'read' | 'think' | 'listen' | 'glad'

interface Pose {
  x: number
  y: number
  lid: number
  card: number
}
const REST: Pose = { x: 0, y: 0, lid: 1, card: 0 }

const clamp = (n: number) => Math.max(0, Math.min(1, n))

function poseFor(mood: Mood, t: number, look: number, loud: number): Pose {
  switch (mood) {
    case 'read':
      return { x: -0.7 + 1.4 * clamp(look), y: 1, lid: 1, card: 0 }
    case 'think':
      return { x: Math.sin((t / 950) * Math.PI), y: -0.7, lid: 1, card: 0.62 + 0.38 * Math.sin((t / 750) * Math.PI) }
    case 'listen':
      return { x: 0, y: 0, lid: 1.16, card: loud * 0.55 }
    case 'glad':
      return { ...REST, card: 0.25 }
    default:
      return REST
  }
}

/** A blink: down and up. */
const BLINK_MS = 190
const nextBlink = () => 2400 + Math.random() * 3200

export interface LiveWalletProps {
  size: number
  mood: Mood
  /** 0 to 1: how far along the field the caret is. */
  look?: number
  /** 0 to 1: how loud the voice is now. Read each frame, so it never draws React again. */
  loud?: RefObject<number>
  className?: string
}

/**
 * The wallet, alive. It draws only while something about it is moving: at
 * rest it is a still picture that blinks now and then, so a page left open
 * costs nothing. With motion reduced it still smiles and still looks, and
 * goes there at once.
 */
export default function LiveWallet({ size, mood, look = 0, loud, className }: LiveWalletProps) {
  const svg = useRef<SVGSVGElement>(null)
  const reduce = useReduceMotion()
  const now = useRef(REST)
  const aim = useRef({ mood, look })
  const wake = useRef(() => {})

  useEffect(() => {
    aim.current = { mood, look }
    wake.current()
  }, [mood, look])

  useEffect(() => {
    const el = svg.current
    if (!el) return
    const card = el.querySelector<SVGGElement>('[data-part="card"]')
    const eyes = [...el.querySelectorAll<SVGGElement>('[data-part="eye"]')].map((g, i) => ({
      ball: g.querySelector('ellipse')!,
      smile: g.querySelector('path')!,
      at: i ? EYES.right : EYES.left,
    }))
    let frame = 0
    let last = 0
    let blinkAt = 0
    let timer = 0
    const began = performance.now()

    const draw = (p: Pose, shut: number) => {
      const glad = aim.current.mood === 'glad'
      card?.setAttribute('transform', `translate(${p.card * -14} ${p.card * -46})`)
      for (const { ball, smile, at } of eyes) {
        ball.setAttribute('visibility', glad ? 'hidden' : 'visible')
        smile.setAttribute('visibility', glad ? 'visible' : 'hidden')
        ball.setAttribute('cx', String(at.x + p.x * 16))
        ball.setAttribute('cy', String(at.y + p.y * 14))
        ball.setAttribute('ry', String(Math.max(3.5, EYES.ry * p.lid * (1 - shut))))
      }
    }

    const step = (t: number) => {
      frame = 0
      const { mood: m, look: at } = aim.current
      // Still poses when motion is reduced: a look, with nothing on its way there.
      const want = poseFor(m, reduce ? 0 : t - began, at, loud?.current ?? 0)
      const dt = Math.min(64, t - (last || t))
      last = t
      const k = reduce ? 1 : 1 - Math.exp(-dt / 70)
      const p = now.current
      const next = {
        x: p.x + (want.x - p.x) * k,
        y: p.y + (want.y - p.y) * k,
        lid: p.lid + (want.lid - p.lid) * k,
        card: p.card + (want.card - p.card) * k,
      }
      now.current = next
      const since = t - blinkAt
      const blinking = blinkAt > 0 && since < BLINK_MS
      draw(next, blinking ? Math.sin((since / BLINK_MS) * Math.PI) : 0)
      const moving = Math.max(...(['x', 'y', 'lid', 'card'] as const).map(a => Math.abs(want[a] - next[a]))) > 0.004
      const busy = !reduce && (m === 'think' || m === 'listen')
      if (moving || blinking || busy || !dt) frame = requestAnimationFrame(step)
      else last = 0
    }
    wake.current = () => {
      if (!frame) frame = requestAnimationFrame(step)
    }
    const blink = () => {
      blinkAt = performance.now()
      wake.current()
      timer = window.setTimeout(blink, nextBlink())
    }
    if (!reduce) timer = window.setTimeout(blink, 1100)
    wake.current()
    return () => {
      cancelAnimationFrame(frame)
      clearTimeout(timer)
      wake.current = () => {}
    }
  }, [reduce, loud])

  return <WalletFace ref={svg} size={size} live className={className} />
}
