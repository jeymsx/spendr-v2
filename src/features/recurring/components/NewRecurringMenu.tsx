import { useNavigate } from 'react-router-dom'

import { NEW_RECURRING } from '@/features/recurring/lib/newRecurring'
import FlowArrow from '@/shared/components/FlowArrow'
import Menu, { MenuItem } from '@/shared/ui/Menu'

import type { MenuAnchor, MenuProps } from '@/shared/ui/Menu'

export interface NewRecurringMenuProps {
  /** The + button's box; null is closed. */
  at: MenuAnchor | null
  onClose: () => void
  align?: MenuProps['align']
}

/** What the Recurring page's + offers: a bill, income or a transfer. */
export default function NewRecurringMenu({ at, onClose, align = 'end' }: NewRecurringMenuProps) {
  const navigate = useNavigate()
  return (
    <Menu at={at} onClose={onClose} align={align} width={196} label="New recurring">
      {NEW_RECURRING.map(({ type, label, path, way, colour }) => (
        <MenuItem key={type} icon={<FlowArrow way={way} />} iconClass={colour} onSelect={() => navigate(path)}>
          {label}
        </MenuItem>
      ))}
    </Menu>
  )
}
