import { Fragment, useMemo, useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'

import { setAskOpen, useAskOpen } from '@/features/ask/lib/askPane'
import { quickActionCounts } from '@/features/home/components/Shared'
import WalletFace from '@/shared/components/WalletFace'
import useRates from '@/shared/hooks/useRates'
import { useTable } from '@/shared/hooks/useTable'
import { useBaseCurrency } from '@/shared/providers/CurrencyContext'
import {
  IHome,
  IList,
  IWallet,
  IChart,
  IGauge,
  ITarget,
  IGift,
  IRepeat,
  IUsers,
  INote,
  ITrophy,
  ISettings,
  ISidebar,
} from '@/shared/ui/desktop/Icons'

import type { IconProps } from '@/shared/ui/desktop/Icons'

/**
 * The desktop's navigation: every section in one quiet column.
 *
 * Grouped as the app thinks of them - your money, your plans, the rest -
 * with Settings at the foot. The badges are the phone's own (Home's
 * quick-action counts: only what you can act on, and acting clears them).
 * Adding, searching, notifications and your account live in the top bar;
 * importing a CSV is on Transactions, beside exporting one.
 *
 * Folds to its icons (the button beside the name, or the logo when folded),
 * remembered per browser; folded by default on a window under 1280px.
 */

/** A section in the sidebar. `also`: another address that is this section too. */
interface NavEntry {
  to: string
  label: string
  Icon: (p: IconProps) => React.ReactNode
  badge?: number
  also?: string
}

/** Where the sidebar's folded or open state is kept, per browser. */
const COLLAPSE_KEY = 'spendr-sidebar'

function initiallyCollapsed() {
  try {
    const saved = localStorage.getItem(COLLAPSE_KEY)
    if (saved) return saved === 'collapsed'
  } catch {
    /* storage off */
  }
  return typeof window !== 'undefined' && window.innerWidth < 1280
}

/**
 * A section's link. With the label showing it needs no tooltip; folded to
 * its icon, the label is its name (aria-label) and the browser's own
 * tooltip, with the count read out when there is one.
 */
type NavItemProps = NavEntry & { end?: boolean; collapsed?: boolean }

function NavItem({ to, label, Icon, badge = 0, end = false, also, collapsed = false }: NavItemProps) {
  const { pathname } = useLocation()
  const alsoHere = !!also && pathname.startsWith(also)
  const name = badge > 0 ? `${label}, ${badge} to see to` : label
  return (
    <NavLink
      to={to}
      end={end}
      className={({ isActive }) => `d-nav-item${isActive || alsoHere ? ' is-active' : ''}`}
      title={collapsed ? label : undefined}
      aria-label={collapsed ? name : undefined}
    >
      <span className="d-nav-icon" aria-hidden="true">
        <Icon size={18} />
      </span>
      <span className="d-nav-label flex-1 truncate">{label}</span>
      {badge > 0 && (
        <>
          <span className="d-nav-count" aria-label={`${badge} to see to`}>
            {badge > 9 ? '9+' : badge}
          </span>
          <span className="d-nav-dot" aria-hidden="true" />
        </>
      )}
    </NavLink>
  )
}

/** Ask Spendr is not a page here: it opens beside whichever one is up. */
function AskItem({ collapsed }: { collapsed: boolean }) {
  const open = useAskOpen()
  return (
    <button
      type="button"
      className={`d-nav-item d-nav-ask${open ? ' is-active' : ''}`}
      aria-pressed={open}
      aria-label={collapsed ? 'Ask Spendr' : undefined}
      title={collapsed ? 'Ask Spendr' : undefined}
      onClick={() => setAskOpen(!open)}
    >
      <span className="d-nav-icon" aria-hidden="true">
        <WalletFace size={22} />
      </span>
      <span className="d-nav-label flex-1 truncate">Ask Spendr</span>
    </button>
  )
}

export default function WebSidebar() {
  const [collapsed, setCollapsed] = useState(initiallyCollapsed)
  const toggle = () =>
    setCollapsed(c => {
      const next = !c
      try {
        localStorage.setItem(COLLAPSE_KEY, next ? 'collapsed' : 'open')
      } catch {
        /* storage off */
      }
      return next
    })

  // The phone's quick-action badges, read the same way (dashboard/shared.tsx).
  const recurring = useTable('recurring', [])
  const debts = useTable('debts', [])
  const goals = useTable('goals', [])
  const accounts = useTable('accounts', [])
  const wishes = useTable('wishes', [])
  const base = useBaseCurrency()
  const { table: rates } = useRates()
  const counts = useMemo(
    () => quickActionCounts({ recurring, debts, goals, accounts, wishes, base, rates }),
    [recurring, debts, goals, accounts, wishes, base, rates],
  )

  const money: NavEntry[] = [
    { to: '/', label: 'Home', Icon: IHome },
    { to: '/transactions', label: 'Transactions', Icon: IList },
    { to: '/accounts', label: 'Accounts', Icon: IWallet },
    { to: '/insights', label: 'Insights', Icon: IChart },
  ]
  const plans: NavEntry[] = [
    // A category's page is part of the budget.
    { to: '/budget', label: 'Budget', Icon: IGauge, also: '/categories/' },
    { to: '/goals', label: 'Goals', Icon: ITarget, badge: counts.goals },
    { to: '/wishlist', label: 'Wishlist', Icon: IGift, badge: counts.wishes },
    { to: '/recurring', label: 'Recurring', Icon: IRepeat, badge: counts.bills },
    { to: '/debts', label: 'Debts', Icon: IUsers, badge: counts.debts },
  ]
  const more: NavEntry[] = [
    { to: '/notes', label: 'Notes', Icon: INote },
    { to: '/achievements', label: 'Achievements', Icon: ITrophy },
  ]

  return (
    <aside className={`d-sidebar shrink-0 h-full flex flex-col${collapsed ? ' is-collapsed' : ''}`}>
      <div className="d-brand">
        {collapsed ? (
          <button
            type="button"
            className="web-brand-toggle"
            onClick={toggle}
            aria-label="Open sidebar"
            title="Open sidebar"
          >
            <img src="/icons/icon-192.png" alt="" width={32} height={32} className="d-brand-logo web-brand" />
            <span className="web-brand-swap" aria-hidden="true">
              <ISidebar size={18} />
            </span>
          </button>
        ) : (
          <>
            <img src="/icons/icon-192.png" alt="" width={32} height={32} className="d-brand-logo" />
            <span className="d-brand-name flex-1">Spendr</span>
            <button
              type="button"
              className="web-sidebar-fold"
              onClick={toggle}
              aria-label="Close sidebar"
              title="Close sidebar"
            >
              <ISidebar size={16} />
            </button>
          </>
        )}
      </div>

      <nav className="d-nav flex-1 min-h-0 overflow-y-auto no-scrollbar" aria-label="Spendr">
        {money.map(i => (
          <Fragment key={i.to}>
            <NavItem {...i} end={i.to === '/'} collapsed={collapsed} />
            {i.to === '/' && <AskItem collapsed={collapsed} />}
          </Fragment>
        ))}
        <p className="d-nav-heading">Plan</p>
        {plans.map(i => (
          <NavItem key={i.to} {...i} collapsed={collapsed} />
        ))}
        <p className="d-nav-heading">More</p>
        {more.map(i => (
          <NavItem key={i.to} {...i} collapsed={collapsed} />
        ))}
      </nav>

      <div className="d-sidebar-foot">
        <NavItem to="/settings" label="Settings" Icon={ISettings} collapsed={collapsed} />
      </div>
    </aside>
  )
}
