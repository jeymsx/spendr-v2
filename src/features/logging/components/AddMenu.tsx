import { useNavigate } from 'react-router-dom'

import FlowArrow from '@/shared/components/FlowArrow'
import Menu, { MenuItem } from '@/shared/ui/Menu'

import type { MenuAnchor } from '@/shared/ui/Menu'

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
        <MenuItem key={path} icon={<FlowArrow way={way} />} iconClass={colour} onSelect={() => navigate(path)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  )
}
