import { motion } from 'motion/react'
import { useMemo } from 'react'

import { achievementArt } from '@/features/achievements/lib/achievements'
import { useReduceMotion } from '@/shared/hooks/useReduceMotion'
import { glassBadgeSvg, svgUrl } from '@/shared/lib/glass'

// The rows' wrapper is 180% of the screen wide: this fades each row out at the screen's own edges.
const FEATHER = 'linear-gradient(90deg, transparent 18%, black 34%, black 66%, transparent 82%)'

interface BadgeMarqueeProps {
  kinds: Array<{ key: string; name: string }>
  hue: string
}

/**
 * Every kind of badge earned, on three rows that slide past each other at the
 * field's own slant: the year's collection, all at once. Held still with
 * Reduce motion.
 */
export function BadgeMarquee({ kinds, hue }: BadgeMarqueeProps) {
  const reduce = useReduceMotion()
  // Each badge drawn once, as a picture every copy in the rows shares: tens of
  // live glass drawings made the rows stutter with many badges.
  const arts = useMemo(
    () =>
      kinds.flatMap(k => {
        const a = achievementArt(k.key)
        return a
          ? [
              {
                key: k.key,
                src: svgUrl(glassBadgeSvg({ glyph: a.glyph, hue, shape: a.shape, shadow: true, id: 'gb' })),
              },
            ]
          : []
      }),
    [kinds, hue],
  )
  if (!arts.length) return null
  // Three rows, each starting a different badge along, so no two line up.
  const rows = [0, 1, 2].map(r => arts.map((_, i) => arts[(i + r) % arts.length]))
  return (
    <motion.div
      className="absolute left-[-40%] right-[-40%] top-[46%] -translate-y-1/2 flex flex-col gap-1 pointer-events-none"
      style={{ rotate: -8 }}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.9, ease: 'linear', delay: 0.6 }}
      aria-hidden="true"
    >
      {rows.map((row, r) => {
        // Enough badges in one pass to run past the screen's edge, then the
        // pass twice, so sliding by exactly one pass loops without a seam.
        const pass = []
        while (pass.length < 10) pass.push(...row)
        const from = r % 2 ? '-50%' : '0%'
        const to = r % 2 ? '0%' : '-50%'
        return (
          // Feathered at both ends, so a row fades in and out rather than cut off.
          <div key={r} className="flex" style={{ maskImage: FEATHER, WebkitMaskImage: FEATHER }}>
            <motion.div
              className="flex w-max shrink-0 will-change-transform"
              initial={{ x: from }}
              animate={reduce ? { x: from } : { x: [from, to] }}
              transition={{ duration: pass.length * 2.4, ease: 'linear', repeat: Infinity }}
            >
              {[...pass, ...pass].map((b, i) => (
                <img
                  key={i}
                  src={b.src}
                  alt=""
                  width={72}
                  height={72}
                  draggable={false}
                  decoding="async"
                  className="mx-1 shrink-0 select-none"
                />
              ))}
            </motion.div>
          </div>
        )
      })}
    </motion.div>
  )
}
