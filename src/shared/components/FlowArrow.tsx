/** The three ways money moves, as arrows: out, in, across. */
const ARROWS = {
  out: ['M10 15V5', '5,9 10,4 15,9'],
  in: ['M10 5v10', '5,11 10,16 15,11'],
  across: ['M3 7h12M17 13H5', '12,4 16,7 12,10', '8,10 4,13 8,16'],
}

export interface FlowArrowProps {
  way: keyof typeof ARROWS
}

/**
 * The arrow in front of Expense, Income and Transfer in a menu. The Add
 * button and Recurring's + ask the same question, so they draw it once.
 */
export default function FlowArrow({ way }: FlowArrowProps) {
  const [line, ...heads] = ARROWS[way]
  return (
    <svg
      width="20"
      height="20"
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={line} />
      {heads.map(h => (
        <polyline key={h} points={h} />
      ))}
    </svg>
  )
}
