import { DATE_OPTS } from '@/features/transactions/lib/shared'
import DateInput from '@/shared/ui/DateInput'
import Btn from '@/shared/ui/desktop/Button'
import { Segmented, SearchInput } from '@/shared/ui/desktop/Controls'
import { AccountTile, CategoryTile } from '@/shared/ui/desktop/Display'
import { ICalendar, IChevronDown, ITag, IX, IWallet } from '@/shared/ui/desktop/Icons'
import Popover, { MenuItem, MenuSep } from '@/shared/ui/desktop/Popover'

import { shortDate } from './TxParts'

import type { Filters } from '@/features/transactions/lib/webTxTable'
import type { Account, Category } from '@/types'

/**
 * The search and the filters, in a bar across the top of the table.
 */
interface FilterBarProps {
  search: string
  onSearch: (v: string) => void
  filters: Filters
  setFilters: (p: Partial<Filters>) => void
  accounts: Account[]
  categories: Category[]
  narrowed: boolean
  onClear: () => void
}

export function TxFilterBar({
  search,
  onSearch,
  filters,
  setFilters,
  accounts,
  categories,
  narrowed,
  onClear,
}: FilterBarProps) {
  const rangeLabel =
    filters.range === 'custom'
      ? [filters.from && shortDate(`${filters.from}T00:00:00`), filters.to && shortDate(`${filters.to}T00:00:00`)]
          .filter(Boolean)
          .join(' – ') || 'Custom'
      : (DATE_OPTS.find(o => o.value === filters.range)?.label ?? 'All time')
  const cats = categories
    .filter(c => (filters.type === 'all' || filters.type === 'transfer' ? true : c.type === filters.type))
    .sort((a, b) => (a.sort_order ?? 999) - (b.sort_order ?? 999) || a.name.localeCompare(b.name))
  const visibleAccounts = accounts
    .filter(a => !a.archived)
    .sort((a, b) => (a.sort_order ?? 9999) - (b.sort_order ?? 9999))

  return (
    <div className="d-toolbar">
      <SearchInput
        value={search}
        onChange={onSearch}
        placeholder="Search descriptions, categories, accounts, amounts"
        className="flex-1 min-w-[150px] max-w-[320px]"
      />
      <Segmented
        label="Type"
        value={filters.type}
        onChange={v => setFilters({ type: v, category: null })}
        options={[
          { value: 'all', label: 'All' },
          { value: 'expense', label: 'Expenses' },
          { value: 'inflow', label: 'Income' },
          { value: 'transfer', label: 'Transfers' },
        ]}
      />
      <Popover
        role="dialog"
        label="Date range"
        width={260}
        trigger={
          <Btn
            size="sm"
            variant={filters.range !== 'all' ? 'secondary' : 'ghost'}
            icon={<ICalendar size={14} />}
            iconRight={<IChevronDown size={13} />}
          >
            {rangeLabel}
          </Btn>
        }
      >
        <div className="p-1">
          {/* Ticked as the category filter's rows are (MenuItem's own tick), not with a text ✓. */}
          {DATE_OPTS.filter(o => o.value !== 'custom').map(o => (
            <MenuItem key={o.value} checked={filters.range === o.value} onSelect={() => setFilters({ range: o.value })}>
              {o.label}
            </MenuItem>
          ))}
          <div className="d-menu-sep" />
          <div className="px-2.5 pt-1.5 pb-2">
            <div className="text-12 font-medium text-[var(--d-text-2)] mb-1.5">Custom range</div>
            <div className="flex items-center gap-1.5">
              <DateInput
                numeric
                clearable
                className="d-input flex-1 min-w-0 text-13 whitespace-nowrap tabular-nums"
                style={{ paddingInline: 12 }}
                aria-label="From"
                placeholder="From"
                max={filters.to || undefined}
                value={filters.from}
                onChange={e => setFilters({ range: 'custom', from: e.target.value })}
              />
              <span className="d-cell-faint">–</span>
              <DateInput
                numeric
                clearable
                align="end"
                className="d-input flex-1 min-w-0 text-13 whitespace-nowrap tabular-nums"
                style={{ paddingInline: 12 }}
                aria-label="To"
                placeholder="To"
                min={filters.from || undefined}
                value={filters.to}
                onChange={e => setFilters({ range: 'custom', to: e.target.value })}
              />
            </div>
          </div>
        </div>
      </Popover>
      <Popover
        role="dialog"
        label="Accounts"
        width={260}
        trigger={
          <Btn
            size="sm"
            variant={filters.accounts.length ? 'secondary' : 'ghost'}
            icon={<IWallet size={14} />}
            iconRight={<IChevronDown size={13} />}
          >
            <span className="truncate">
              {filters.accounts.length === 0
                ? 'All accounts'
                : filters.accounts.length === 1
                  ? filters.accounts[0]
                  : `${filters.accounts.length} accounts`}
            </span>
          </Btn>
        }
      >
        <div className="p-1 max-h-[340px] overflow-y-auto">
          {visibleAccounts.map(a => {
            const on = filters.accounts.includes(a.name)
            return (
              <label key={a.id} className="d-menu-item cursor-pointer">
                <input
                  type="checkbox"
                  className="d-check"
                  checked={on}
                  onChange={() =>
                    setFilters({
                      accounts: on ? filters.accounts.filter(n => n !== a.name) : [...filters.accounts, a.name],
                    })
                  }
                />
                <AccountTile account={a} size="sm" />
                <span className="flex-1 truncate">{a.name}</span>
              </label>
            )
          })}
          {filters.accounts.length > 0 && (
            <>
              <div className="d-menu-sep" />
              <button type="button" className="d-menu-item" onClick={() => setFilters({ accounts: [] })}>
                <span className="d-cell-muted">Any account</span>
              </button>
            </>
          )}
        </div>
      </Popover>
      {filters.type !== 'transfer' && (
        <Popover
          role="menu"
          label="Category"
          width={240}
          trigger={
            <Btn
              size="sm"
              variant={filters.category ? 'secondary' : 'ghost'}
              icon={<ITag size={14} />}
              iconRight={<IChevronDown size={13} />}
            >
              <span className="truncate">{filters.category ?? 'All categories'}</span>
            </Btn>
          }
        >
          <div className="max-h-[340px] overflow-y-auto">
            <MenuItem checked={!filters.category} onSelect={() => setFilters({ category: null })}>
              All categories
            </MenuItem>
            <MenuSep />
            {cats.map(c => (
              <MenuItem
                key={c.id}
                icon={<CategoryTile cat={c} size="sm" />}
                checked={filters.category === c.name}
                onSelect={() => setFilters({ category: c.name })}
              >
                {c.name}
              </MenuItem>
            ))}
          </div>
        </Popover>
      )}
      {narrowed && (
        <Btn size="sm" variant="ghost" icon={<IX size={14} />} onClick={onClear}>
          Clear
        </Btn>
      )}
    </div>
  )
}
