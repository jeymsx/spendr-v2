import { useNavigate } from 'react-router-dom'

import Menu, { MenuItem } from '@/shared/ui/Menu'

import type { MenuAnchor } from '@/shared/ui/Menu'

/** The three ways money moves, as arrows: out, in, across. */
const ARROWS = {
  out: ['M10 15V5', '5,9 10,4 15,9'],
  in: ['M10 5v10', '5,11 10,16 15,11'],
  across: ['M3 7h12M17 13H5', '12,4 16,7 12,10', '8,10 4,13 8,16'],
}

function Arrow({ way }: { way: keyof typeof ARROWS }) {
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

const ACTIONS = [
  { label: 'Expense', path: '/expense', way: 'out', colour: 'text-red-500 dark:text-red-400' },
  { label: 'Income', path: '/inflow', way: 'in', colour: 'text-emerald-600 dark:text-emerald-400' },
  { label: 'Transfer', path: '/transfer', way: 'across', colour: 'text-primary' },
] as const

export interface AddMenuProps {
  /** The Add button's box; null is closed. */
  at: MenuAnchor | null
  onClose: () => void
}

/**
 * What the Add button offers, right above it.
 *
 * It was a sheet with three cards in it: the screen blurred and a panel rose
 * from the bottom, to hold three words your thumb was already next to.
 */
export default function AddMenu({ at, onClose }: AddMenuProps) {
  const navigate = useNavigate()
  return (
    <Menu at={at} onClose={onClose} align="center" width={196} label="Add a transaction">
      {ACTIONS.map(({ label, path, way, colour }) => (
        <MenuItem key={path} icon={<Arrow way={way} />} iconClass={colour} onSelect={() => navigate(path)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  )
}
