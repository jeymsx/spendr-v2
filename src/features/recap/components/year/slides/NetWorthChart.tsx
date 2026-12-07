import { motion } from 'motion/react'
import { useId } from 'react'

import { EASE_COUNT } from '@/features/recap/lib/year/yearSlideKit'
import { YEAR_TEXT } from '@/features/recap/lib/year/yearTheme'

interface NetWorthChartProps {
  path: string
  end: number[]
  label: string
  color: string
}

/**
 * The year's net worth as a landscape across the screen's lower half: edge
 * to edge and down to the screen's foot, under the share button. Drawn in
 * from the left. The fill fades from the key into the ground, so the field
 * behind it is hidden low down and the line is the one thing that reads.
 */
export function NetWorthChart({ path, end, label, color }: NetWorthChartProps) {
  const id = useId().replace(/:/g, '')
  return (
    <div
      className="absolute inset-x-0 pointer-events-none"
      // From the middle of the slide past the stage's foot, to the screen's bottom edge.
      style={{ top: '48%', bottom: 'calc(-1 * (max(16px, env(safe-area-inset-bottom)) + 64px))' }}
      aria-hidden="true"
    >
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="absolute inset-0 w-full h-full overflow-visible">
        <defs>
          <linearGradient id={`${id}-fill`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor={color} stopOpacity="0.42" />
            <stop offset="0.4" stopColor={color} stopOpacity="0.16" />
            {/* Clear by the foot, so the field shows through rather than a dark band. */}
            <stop offset="0.85" stopColor={color} stopOpacity="0" />
          </linearGradient>
          <clipPath id={`${id}-in`}>
            <motion.rect
              x="0"
              y="-10"
              height="120"
              initial={{ width: 0 }}
              animate={{ width: 100 }}
              transition={{ duration: 1.8, ease: EASE_COUNT, delay: 0.9 }}
            />
          </clipPath>
        </defs>
        <g clipPath={`url(#${id}-in)`}>
          <path d={`${path} L100 100 L0 100 Z`} fill={`url(#${id}-fill)`} />
          <path
            d={path}
            fill="none"
            stroke={color}
            strokeWidth="3.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            vectorEffect="non-scaling-stroke"
          />
        </g>
      </svg>
      <motion.span
        className="absolute -translate-x-1/2 -translate-y-[170%] text-17 font-semibold whitespace-nowrap"
        style={{ left: `${Math.min(84, Math.max(16, end[0]))}%`, top: `${end[1]}%`, color: YEAR_TEXT }}
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        transition={{ delay: 2.7 }}
      >
        {label}
      </motion.span>
    </div>
  )
}
