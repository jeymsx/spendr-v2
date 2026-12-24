import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { useNavigate } from 'react-router-dom'

import { useSyncManager } from '@/app/providers/SyncManager'
import { helpTopic } from '@/features/help/lib/help'
import { searchHelp } from '@/features/help/lib/helpSearch'
import { NEW_RECURRING } from '@/features/recurring/lib/newRecurring'
import { foldPlans, planFactor } from '@/features/transactions/lib/installments'
import { searchEverything, txMatches } from '@/features/transactions/lib/search'
import { amountDisplay } from '@/features/transactions/lib/txMoney'
import { txRowWords, planWords } from '@/features/transactions/lib/txRow'
import { useTables, newestFirst } from '@/shared/hooks/useTable'
import { setViewMode } from '@/shared/hooks/useViewMode'
import { fmt } from '@/shared/lib/money/money'
import { tagCounts } from '@/shared/lib/tagWords'
import { CATEGORY_FALLBACK } from '@/shared/lib/tones'
import { useAuth } from '@/shared/providers/AuthContext'
import { useTheme } from '@/shared/providers/ThemeContext'
import { AccountTile, CategoryTile } from '@/shared/ui/desktop/Display'
import {
  IHash,
  ISearch,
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
  IImport,
  ISettings,
  IArrowUpRight,
  IArrowDownLeft,
  ITransfer,
  IZap,
  IPlus,
  IMoon,
  ISun,
  IPhone,
  IRefresh,
  ICornerDownLeft,
  ITag,
  IBell,
  IBroom,
  ISliders,
  ILock,
  IPalette,
  IFileText,
  IHelp,
} from '@/shared/ui/desktop/Icons'
import useFocusTrap from '@/shared/ui/desktop/useFocusTrap'

import { useAddFlow } from './addFlowContext'
import { PaletteContext } from './paletteContext'

/**
 * Search everything, go anywhere, do anything: Ctrl+K (⌘K on a Mac), or /,
 * or the field in the top bar.
 *
 * Empty, it lists the pages and the things you can start. Typed into, it
 * finds pages and actions by name, then accounts, categories, bills, goals
 * and people (features/transactions/lib/search.ts, the phone's own search), then the newest
 * transactions that match - by what they say, their category, account or
 * amount - and the way to all of them in Transactions.
 */

export interface CommandProviderProps {
  children: React.ReactNode
}

export function CommandProvider({ children }: CommandProviderProps) {
  const [open, setOpen] = useState(false)
  const [initial, setInitial] = useState('')
  const openPalette = useCallback((q: string = '') => {
    setInitial(q)
    setOpen(true)
  }, [])

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.defaultPrevented) return
      const k = e.key.toLowerCase()
      const typing = (() => {
        const el = e.target as HTMLElement | null
        return !!el && (el.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(el.tagName))
      })()
      if ((e.ctrlKey || e.metaKey) && k === 'k') {
        e.preventDefault()
        setInitial('')
        setOpen(o => !o)
        return
      }
      if (
        k === '/' &&
        !typing &&
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        !document.querySelector('[role="dialog"], .sheet-panel')
      ) {
        e.preventDefault()
        setInitial('')
        setOpen(true)
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  return (
    <PaletteContext.Provider value={{ openPalette }}>
      {children}
      {open && <CommandPalette initial={initial} onClose={() => setOpen(false)} />}
    </PaletteContext.Provider>
  )
}

interface Item {
  id: string
  group: string
  label: string
  meta?: string
  icon: React.ReactNode
  kbd?: string
  run: () => void
  keywords?: string
}

const PAGES = [
  { to: '/', label: 'Home', Icon: IHome },
  { to: '/transactions', label: 'Transactions', Icon: IList },
  { to: '/accounts', label: 'Accounts', Icon: IWallet },
  { to: '/insights', label: 'Insights', Icon: IChart, keywords: 'reports spending trend net worth forecast' },
  { to: '/budget', label: 'Budget', Icon: IGauge, keywords: 'limits categories' },
  { to: '/goals', label: 'Goals', Icon: ITarget, keywords: 'savings' },
  { to: '/wishlist', label: 'Wishlist', Icon: IGift, keywords: 'wish want buy later cooling off' },
  { to: '/recurring', label: 'Recurring', Icon: IRepeat, keywords: 'bills subscriptions income transfers savings' },
  { to: '/debts', label: 'Debts', Icon: IUsers, keywords: 'people owe lend borrow' },
  { to: '/notes', label: 'Notes', Icon: INote },
  { to: '/achievements', label: 'Achievements', Icon: ITrophy, keywords: 'badges streaks challenges' },
  { to: '/notifications', label: 'Notifications', Icon: IBell },
  { to: '/import', label: 'Import', Icon: IImport, keywords: 'csv' },
  { to: '/settings', label: 'Settings', Icon: ISettings, keywords: 'overview profile' },
  { to: '/settings/preferences', label: 'Preferences', Icon: ISliders, keywords: 'settings theme dark light style' },
  {
    to: '/settings/preferences#app-lock',
    label: 'App lock',
    Icon: ILock,
    keywords: 'settings security face id passkey pin',
  },
  {
    to: '/settings/preferences#smart-logging',
    label: 'Smart reading',
    Icon: ISliders,
    keywords: 'settings notes voice microphone ask questions ai advice',
  },
  { to: '/settings/accent', label: 'Accent colour', Icon: IPalette, keywords: 'settings color theme' },
  { to: '/settings/privacy', label: 'Privacy & terms', Icon: IFileText, keywords: 'settings policy legal' },
  { to: '/settings/categories', label: 'Categories', Icon: ITag, keywords: 'settings' },
  { to: '/settings/budgets', label: 'Budget limits', Icon: IGauge, keywords: 'settings edit budgets' },
  { to: '/settings/backup', label: 'Backup and restore', Icon: ISettings, keywords: 'export' },
  { to: '/settings/tidy', label: 'Tidy entries', Icon: IBroom, keywords: 'settings clean up typo wrong category' },
  { to: '/settings/sync', label: 'Cloud sync', Icon: IRefresh, keywords: 'sign in account cloud' },
  { to: '/help', label: 'Help centre', Icon: IHelp, keywords: 'faq support questions how answers' },
]

/** Where focus goes as the palette opens. */
const PALETTE_FOCUS = ['.d-palette-input'] as const

const hit = (s: string, q: string) => s.toLowerCase().includes(q)

interface CommandPaletteProps {
  initial: string
  onClose: () => void
}

function CommandPalette({ initial, onClose }: CommandPaletteProps) {
  const navigate = useNavigate()
  const { openAdd } = useAddFlow()
  const { theme, setTheme } = useTheme()
  const { user } = useAuth()
  const { runSync } = useSyncManager()
  const [q, setQ] = useState(initial)
  const [active, setActive] = useState(0)
  const inputRef = useRef<HTMLInputElement | null>(null)
  const listRef = useRef<HTMLDivElement | null>(null)
  const rootRef = useRef<HTMLDivElement | null>(null)

  // The field has the focus while it is open, Tab stays in it, and closing hands focus back.
  useFocusTrap(rootRef, true, PALETTE_FOCUS)

  const data = useTables(
    ['accounts', 'categories', 'recurring', 'goals', 'debts', 'transactions'],
    (accounts, categories, recurring, goals, debts, all) => ({
      accounts,
      categories,
      recurring,
      goals,
      debts,
      tags: tagCounts(all).map(t => t.tag),
      txs: newestFirst(all, 'date'),
    }),
    [],
    null,
  )

  const go = useCallback(
    (to: string) => {
      onClose()
      navigate(to)
    },
    [navigate, onClose],
  )

  const actions = useMemo(
    (): Item[] => [
      {
        id: 'a-expense',
        group: 'Create',
        label: 'Add expense',
        icon: <IArrowUpRight />,
        kbd: 'E',
        run: () => {
          onClose()
          openAdd('expense')
        },
        keywords: 'new spend',
      },
      {
        id: 'a-inflow',
        group: 'Create',
        label: 'Add income',
        icon: <IArrowDownLeft />,
        kbd: 'I',
        run: () => {
          onClose()
          openAdd('inflow')
        },
        keywords: 'new inflow',
      },
      {
        id: 'a-transfer',
        group: 'Create',
        label: 'Add transfer',
        icon: <ITransfer />,
        kbd: 'T',
        run: () => {
          onClose()
          openAdd('transfer')
        },
        keywords: 'new move',
      },
      {
        id: 'a-quick',
        group: 'Create',
        label: 'Quick log',
        icon: <IZap />,
        kbd: 'Q',
        run: () => {
          onClose()
          openAdd('quick')
        },
        keywords: 'type',
      },
      {
        id: 'a-account',
        group: 'Create',
        label: 'New account',
        icon: <IPlus />,
        run: () => go('/accounts/new'),
        keywords: 'add wallet bank card',
      },
      ...NEW_RECURRING.map(({ type, label, path }) => ({
        id: `a-recurring-${type}`,
        group: 'Create',
        label: `New recurring ${label.toLowerCase()}`,
        icon: <IPlus />,
        run: () => go(path),
        keywords: 'add subscription repeat schedule',
      })),
      {
        id: 'p-theme',
        group: 'Preferences',
        label: theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode',
        icon: theme === 'dark' ? <ISun /> : <IMoon />,
        run: () => {
          setTheme(theme === 'dark' ? 'light' : 'dark')
          onClose()
        },
        keywords: 'theme appearance',
      },
      {
        id: 'p-mobile',
        group: 'Preferences',
        label: 'Switch to mobile view',
        icon: <IPhone />,
        run: () => {
          onClose()
          setViewMode('mobile')
        },
        keywords: 'phone layout',
      },
      user?.id
        ? {
            id: 'p-sync',
            group: 'Preferences',
            label: 'Sync now',
            icon: <IRefresh />,
            run: () => {
              onClose()
              runSync()
            },
            keywords: 'cloud',
          }
        : {
            id: 'p-sync',
            group: 'Preferences',
            label: 'Sign in to sync',
            icon: <IRefresh />,
            run: () => go('/settings/sync'),
            keywords: 'cloud account',
          },
    ],
    [theme, setTheme, onClose, openAdd, go, user?.id, runSync],
  )

  const items = useMemo(() => {
    const query = q.trim().toLowerCase()
    const out: Item[] = []
    const pages = PAGES.map(p => ({
      id: `page-${p.to}`,
      group: 'Go to',
      label: p.label,
      icon: <p.Icon />,
      run: () => go(p.to),
      keywords: p.keywords ?? '',
    }))
    if (!query) return [...pages.slice(0, 9), ...actions]

    out.push(...pages.filter(p => hit(p.label, query) || hit(p.keywords, query)))
    out.push(...actions.filter(a => hit(a.label, query) || hit(a.keywords ?? '', query)))
    if (data) {
      const acctByName = new Map(data.accounts.map(a => [a.name, a]))
      const catByName = new Map(data.categories.map(c => [c.name, c]))
      for (const g of searchEverything(query, data, 4)) {
        for (const it of g.items) {
          // Every row features/transactions/lib/search hands back has a label; the type leaves it optional.
          const label = it.label as string
          const icon =
            g.group === 'Accounts' ? (
              <AccountTile account={acctByName.get(label)} size="sm" />
            ) : g.group === 'Categories' ? (
              <CategoryTile cat={catByName.get(label)} size="sm" />
            ) : g.group === 'Tags' ? (
              <IHash />
            ) : g.group === 'Goals' ? (
              <ITarget />
            ) : g.group === 'Recurring' ? (
              <IRepeat />
            ) : (
              <IUsers />
            )
          out.push({
            id: `${g.group}-${it.id}`,
            group: g.group,
            label,
            meta: it.meta ?? undefined,
            icon,
            run: () => go(it.to),
          })
        }
      }
      if (query.length >= 2) {
        // An installment plan as its purchase, once (features/transactions/lib/installments).
        const txs = foldPlans(data.txs)
          .filter(t => txMatches(t, query))
          .slice(0, 8)
        for (const t of txs) {
          const cat = t.category ? catByName.get(t.category) : null
          const { title, where } = txRowWords(t, cat)
          const { sign, magnitude, currency } = amountDisplay(t)
          out.push({
            id: `tx-${t.id}`,
            group: 'Transactions',
            label: planWords(t)?.title ?? title,
            meta: `${sign}${fmt(magnitude * planFactor(t), currency)} · ${where} · ${new Date(t.date).toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })}`,
            icon:
              t.type === 'transfer' ? (
                <ITransfer />
              ) : (
                <CategoryTile cat={cat ?? { name: t.category, color: CATEGORY_FALLBACK }} size="sm" />
              ),
            run: () => go(`/transactions?tx=${t.id}`),
          })
        }
        out.push({
          id: 'tx-all',
          group: 'Transactions',
          label: `Search transactions for “${q.trim()}”`,
          icon: <ISearch />,
          run: () => go(`/transactions?q=${encodeURIComponent(q.trim())}`),
        })
      }
    }
    // A question, not a thing in the ledger: the help centre's answers to it (features/help/lib/help.ts).
    if (query.length >= 3) {
      for (const a of searchHelp(query, { limit: 3 })) {
        out.push({
          id: `help-${a.id}`,
          group: 'Help',
          label: a.title,
          meta: helpTopic(a.topic)?.title,
          icon: <IHelp />,
          run: () => go(`/help/${a.id}`),
        })
      }
    }
    return out
  }, [q, data, actions, go])

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView({ block: 'nearest' })
  }, [active])

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setActive(a => Math.min(items.length - 1, a + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setActive(a => Math.max(0, a - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      items[active]?.run()
    } else if (e.key === 'Escape') {
      e.preventDefault()
      e.stopPropagation()
      onClose()
    }
  }

  const grouped: Array<{ group: string; rows: Array<{ item: Item; index: number }> }> = []
  items.forEach((item, index) => {
    const last = grouped[grouped.length - 1]
    if (last && last.group === item.group) last.rows.push({ item, index })
    else grouped.push({ group: item.group, rows: [{ item, index }] })
  })

  return createPortal(
    <div
      ref={rootRef}
      tabIndex={-1}
      className="fixed inset-0 z-[300] flex items-start justify-center pt-[12vh] px-4 outline-none"
      role="dialog"
      aria-modal="true"
      aria-label="Search and commands"
      onKeyDown={onKey}
    >
      {/* No entrance, scrim or panel: it opens on every Ctrl+K and /, and at
          that rate any animation is a wait (pro.css `.d-palette`). */}
      <div className="absolute inset-0 bg-(--scrim-soft)" onClick={onClose} aria-hidden="true" />
      <div className="d-pop d-palette relative w-full max-w-[640px] overflow-hidden flex flex-col max-h-[70vh]">
        <div className="flex items-center gap-2.5 px-4 h-[52px] border-b border-[var(--d-border)] shrink-0">
          <ISearch size={18} className="text-[var(--d-text-3)]" />
          <input
            ref={inputRef}
            value={q}
            onChange={e => {
              setQ(e.target.value)
              setActive(0)
            }}
            placeholder="Search or run a command"
            aria-label="Search"
            role="combobox"
            aria-expanded="true"
            aria-controls="d-palette-list"
            aria-activedescendant={items[active] ? `d-cmd-${active}` : undefined}
            className="d-palette-input flex-1 bg-transparent outline-none text-[15px] text-[var(--d-text)] placeholder:text-[var(--d-text-3)]"
          />
          <kbd className="d-kbd">Esc</kbd>
        </div>
        <div ref={listRef} id="d-palette-list" role="listbox" aria-label="Results" className="overflow-y-auto py-1.5">
          {items.length === 0 && (
            <div className="px-4 py-10 text-center text-13 text-[var(--d-text-2)]">Nothing matches “{q.trim()}”.</div>
          )}
          {grouped.map(g => (
            <div key={g.group} className="px-1.5 pb-1">
              <div className="d-menu-label">{g.group}</div>
              {g.rows.map(({ item, index }) => (
                <div
                  key={item.id}
                  id={`d-cmd-${index}`}
                  data-index={index}
                  role="option"
                  aria-selected={index === active}
                  onMouseMove={() => {
                    if (index !== active) setActive(index)
                  }}
                  onClick={() => item.run()}
                  className="d-menu-item cursor-pointer h-9"
                  data-active={index === active}
                >
                  <span className="w-[22px] flex justify-center text-[var(--d-text-3)]">{item.icon}</span>
                  <span className="flex-1 min-w-0 truncate">{item.label}</span>
                  {item.meta && (
                    <span className="text-12 text-[var(--d-text-3)] truncate max-w-[50%] d-num">{item.meta}</span>
                  )}
                  {item.kbd && <span className="d-kbd">{item.kbd}</span>}
                  {index === active && !item.kbd && <ICornerDownLeft size={14} className="text-[var(--d-text-3)]" />}
                </div>
              ))}
            </div>
          ))}
        </div>
        <div className="flex items-center gap-4 px-4 h-9 border-t border-[var(--d-border)] text-11 text-[var(--d-text-3)] shrink-0">
          <span className="flex items-center gap-1.5">
            <kbd className="d-kbd">↑</kbd>
            <kbd className="d-kbd">↓</kbd> to move
          </span>
          <span className="flex items-center gap-1.5">
            <kbd className="d-kbd">↵</kbd> to open
          </span>
        </div>
      </div>
    </div>,
    document.body,
  )
}
