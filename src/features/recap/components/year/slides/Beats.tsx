import { motion } from 'motion/react'

import { RISE } from '@/features/recap/lib/year/yearSlideKit'

import type { ReactNode, CSSProperties } from 'react'

interface BeatsProps {
  children: ReactNode
  className?: string
}

export function Beats({ children, className = '' }: BeatsProps) {
  return (
    <motion.div
      className={`relative h-full flex flex-col items-center text-center px-6 ${className}`}
      initial="hidden"
      animate="shown"
      variants={{ shown: { transition: { staggerChildren: 0.1, delayChildren: 0.2 } } }}
    >
      {children}
    </motion.div>
  )
}

interface BeatProps {
  children: ReactNode
  className?: string
  style?: CSSProperties
}

/** One line, rising in its turn. */
export function Beat({ children, className = '', style }: BeatProps) {
  return (
    <motion.div className={className} style={style} variants={RISE}>
      {children}
    </motion.div>
  )
}

interface LaterProps {
  children: ReactNode
  after?: number
  className?: string
  style?: CSSProperties
}

/**
 * Words that fade in on their own, `after` seconds in: what a figure means,
 * once the figure is there.
 */
export function Later({ children, after = 0.75, className = '', style }: LaterProps) {
  return (
    <motion.div
      className={className}
      style={style}
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      transition={{ duration: 0.77, ease: 'linear', delay: after }}
    >
      {children}
    </motion.div>
  )
}
