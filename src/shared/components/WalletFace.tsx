import { forwardRef, useId } from 'react'

/* design-ok: the app icon's own artwork, whose colours are the logo's in either theme. */
const INK = { card: ['#3aa2ff', '#0d4fc4'], front: ['#1f69e2', '#4a9bf4', '#8fd2fd'], back: '#d5ecfd', eye: '#fff' }

export interface WalletFaceProps {
  /** Its width and height, in px. */
  size: number
  className?: string
  /** Drawn to be moved (features/ask/components/LiveWallet.tsx): a smile waits behind each eye. */
  live?: boolean
}

/** Its eyes at rest: where they sit in the drawing, for whatever moves them. */
export const EYES = { left: { x: 270, y: 308 }, right: { x: 350, y: 308 }, rx: 20, ry: 23.6 }
const smile = ({ x, y }: { x: number; y: number }) => `M${x - 21} ${y + 8} Q${x} ${y - 24} ${x + 21} ${y + 8}`

/**
 * Spendr's wallet, awake: the app icon's own drawing, with the dot on its
 * front opened into two eyes. It stands beside the things Spendr offers to do
 * by itself. A picture, so it says nothing to a screen reader.
 */
const WalletFace = forwardRef<SVGSVGElement, WalletFaceProps>(function WalletFace(
  { size, className = '', live = false },
  ref,
) {
  // Two on one page each need their own gradients.
  const id = useId()
  return (
    <svg
      ref={ref}
      width={size}
      height={size}
      viewBox="40 40 436 436"
      aria-hidden="true"
      className={`block shrink-0 overflow-visible ${className}`}
    >
      <defs>
        <linearGradient id={`${id}card`} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0" stopColor={INK.card[0]} />
          <stop offset="1" stopColor={INK.card[1]} />
        </linearGradient>
        <linearGradient id={`${id}front`} x1="0.2" y1="0" x2="0.7" y2="1">
          <stop offset="0" stopColor={INK.front[0]} />
          <stop offset="0.55" stopColor={INK.front[1]} />
          <stop offset="1" stopColor={INK.front[2]} />
        </linearGradient>
      </defs>
      <path
        d="M64 126a36 36 0 0 1 36-36h58c12 0 20 6 28 13 9 8 16 11 28 11h178a36 36 0 0 1 36 36v236a36 36 0 0 1-36 36H100a36 36 0 0 1-36-36Z"
        fill={INK.back}
      />
      <g data-part="card">
        <rect
          x="128"
          y="142"
          width="248"
          height="188"
          rx="44"
          transform="rotate(-31 252 236)"
          fill={`url(#${id}card)`}
        />
      </g>
      <path
        d="M64 330v56a36 36 0 0 0 36 36h20c30 0 49-18 49-48V240a36 36 0 0 1 36-36h210a36 36 0 0 1 36 36v146a36 36 0 0 1-36 36H112"
        fill={`url(#${id}front)`}
      />
      <path d="M64 330v56a36 36 0 0 0 36 36h20c30 0 49-18 49-48v-44Z" fill={INK.back} />
      {[EYES.left, EYES.right].map(eye => (
        <g key={eye.x} data-part="eye">
          <ellipse cx={eye.x} cy={eye.y} rx={EYES.rx} ry={EYES.ry} fill={INK.eye} />
          {live && (
            <path
              d={smile(eye)}
              fill="none"
              stroke={INK.eye}
              strokeWidth="13"
              strokeLinecap="round"
              visibility="hidden"
            />
          )}
        </g>
      ))}
    </svg>
  )
})

export default WalletFace
