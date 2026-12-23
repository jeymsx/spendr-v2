import { useState } from 'react'

import { MONEY_IN } from '@/shared/lib/tones'
import Btn from '@/shared/ui/desktop/Button'
import { Bars, InOutBars, Ring } from '@/shared/ui/desktop/Charts'
import { SearchInput, Segmented, Tabs } from '@/shared/ui/desktop/Controls'
import DataTable from '@/shared/ui/desktop/DataTable'
import DatePanel from '@/shared/ui/desktop/DatePanel'
import Dialog from '@/shared/ui/desktop/Dialog'
import { Empty, Money, Progress, Stat } from '@/shared/ui/desktop/Display'
import Drawer from '@/shared/ui/desktop/Drawer'
import Feather from '@/shared/ui/desktop/Feather'
import { ICalendar, IEdit, IPlus, ISearch, ITag, ITarget, ITrash, IWallet } from '@/shared/ui/desktop/Icons'
import Panel from '@/shared/ui/desktop/Panel'
import Popover, { MenuItem, MenuSep } from '@/shared/ui/desktop/Popover'
import Sankey from '@/shared/ui/desktop/Sankey'
import { RowsSkeleton } from '@/shared/ui/desktop/Skeletons'

import { DsSection, Lead, Rules, Unsettled } from './Kit'

import type { Column } from '@/shared/ui/desktop/DataTable'

/*
 * The computer's own primitives (src/shared/ui/desktop), drawn live. Imported only by
 * the desktop's design-system page: their styles (pro.css) load with the
 * desktop bundle and nowhere else.
 */

const BTN_VARIANTS = ['primary', 'secondary', 'tint', 'ghost', 'danger'] as const

interface Example {
  name: string
  kind: string
  amount: number
}
const ROWS: Example[] = [
  { name: 'Groceries', kind: 'Expense', amount: -2480 },
  { name: 'Salary', kind: 'Income', amount: 24000 },
  { name: 'Grab', kind: 'Expense', amount: -312 },
]
const COLUMNS: Column<Example>[] = [
  { key: 'name', header: 'Name', render: r => r.name },
  { key: 'kind', header: 'Kind', width: 140, render: r => r.kind },
  { key: 'amount', header: 'Amount', width: 160, align: 'right', render: r => <Money value={r.amount} /> },
]
const MONTHS = [
  { label: 'Oct', income: 39000, expense: 31200 },
  { label: 'Nov', income: 32000, expense: 35800 },
  { label: 'Dec', income: 39000, expense: 35788 },
]
const PARTS = [
  { name: 'Rent', value: 12000, color: '#8b5cf6' },
  { name: 'Groceries', value: 6540, color: '#34d399' },
  { name: 'Shopping', value: 5550, color: '#f472b6' },
]
const ICONS = [IPlus, ISearch, IEdit, ITrash, ICalendar, ITag, ITarget, IWallet]

export default function DesktopKit() {
  const [find, setFind] = useState('')
  const [day, setDay] = useState('2026-12-24')
  const [drawer, setDrawer] = useState(false)
  const [seg, setSeg] = useState('month')
  const [tab, setTab] = useState('all')
  const [dialog, setDialog] = useState(false)
  return (
    <>
      <Lead>
        The computer draws its own pages from these, with pro.css’s --d-* tokens. Phone pages shown on the computer (in
        PhonePage or RouteDrawer) keep their own primitives, restyled by web.css.
      </Lead>
      <DsSection title="Btn" note="ui/desktop/Button">
        <Panel>
          <div className="flex flex-wrap items-center gap-2">
            {BTN_VARIANTS.map(v => (
              <Btn key={v} variant={v}>
                {v}
              </Btn>
            ))}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Btn size="sm">Small</Btn>
            <Btn>Medium</Btn>
            <Btn size="lg">Large</Btn>
            <Btn disabled>Disabled</Btn>
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Panel" note="ui/desktop/Panel">
        <Panel
          title="Spending"
          meta="This month"
          actions={
            <Btn size="sm" variant="ghost">
              See all
            </Btn>
          }
        >
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Spent" value="₱18,240" />
            <Stat label="Income" value="₱42,000" tone="pos" />
            <Stat label="Left" value="₱6,760" />
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Controls" note="ui/desktop/Controls">
        <Panel>
          <div className="flex flex-col items-start gap-4">
            <Segmented
              label="Period"
              value={seg}
              onChange={setSeg}
              options={[
                { value: 'week', label: 'Week' },
                { value: 'month', label: 'Month' },
                { value: 'year', label: 'Year' },
              ]}
            />
            <Tabs
              label="Kind"
              value={tab}
              onChange={setTab}
              tabs={[
                { value: 'all', label: 'All' },
                { value: 'out', label: 'Spending' },
                { value: 'in', label: 'Income' },
              ]}
            />
            <SearchInput
              className="w-64"
              value={find}
              onChange={setFind}
              placeholder="Search"
              label="Search the example"
            />
            <div className="w-64">
              <Progress value={64} label="Budget used" />
            </div>
            <Feather className="w-64 no-scrollbar">
              <div className="flex gap-2">
                {['Money', 'Ideas', 'Shopping', 'Travel', 'Work', 'Someday'].map(t => (
                  <span key={t} className="d-badge shrink-0">
                    {t}
                  </span>
                ))}
              </div>
            </Feather>
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Menus, dialogs and drawers" note="ui/desktop/Popover, Dialog, Drawer">
        <Panel>
          <div className="flex flex-wrap items-center gap-2">
            <Popover role="menu" width={220} label="More" trigger={<Btn>Open a menu</Btn>}>
              <MenuItem onSelect={() => {}}>Edit</MenuItem>
              <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
              <MenuSep />
              <MenuItem danger onSelect={() => {}}>
                Delete
              </MenuItem>
            </Popover>
            <Btn onClick={() => setDialog(true)}>Open a dialog</Btn>
            <Btn onClick={() => setDrawer(true)}>Open a drawer</Btn>
            <Popover width={300} label="A day" trigger={<Btn icon={<ICalendar size={15} />}>Pick a day</Btn>}>
              <DatePanel value={day} onPick={setDay} />
            </Popover>
          </div>
        </Panel>
        <Dialog
          open={dialog}
          onClose={() => setDialog(false)}
          title="Delete this account?"
          actions={
            <>
              <Btn onClick={() => setDialog(false)}>Cancel</Btn>
              <Btn variant="danger" onClick={() => setDialog(false)}>
                Delete
              </Btn>
            </>
          }
        >
          <p>Its transactions stay in Recently deleted for 30 days.</p>
        </Dialog>
        <Drawer open={drawer} onClose={() => setDrawer(false)} title="Groceries" label="Example">
          <p className="p-5 text-14 text-[var(--d-text-2)]">
            One thing from the page, beside the page. The rest of it stays readable.
          </p>
        </Drawer>
      </DsSection>
      <DsSection title="Table" note="ui/desktop/DataTable">
        <Panel flush className="overflow-hidden">
          <DataTable label="Example" columns={COLUMNS} rows={ROWS} rowKey={r => r.name} />
        </Panel>
      </DsSection>
      <DsSection title="Charts" note="ui/desktop/Charts, Sankey">
        <div className="grid grid-cols-2 gap-3">
          <Panel title="In and out">
            <InOutBars data={MONTHS} height={160} />
          </Panel>
          <Panel title="Spent">
            <Bars data={MONTHS.map(m => ({ label: m.label, value: m.expense }))} height={160} />
          </Panel>
        </div>
        <Panel title="Where it went">
          <div className="flex justify-center">
            <Ring data={PARTS} size={160} />
          </div>
        </Panel>
        <Panel title="Cash flow">
          <Sankey
            sources={[{ name: 'Salary', value: 24090, color: MONEY_IN }]}
            targets={PARTS}
            middle="Money in"
            height={220}
          />
        </Panel>
      </DsSection>
      <DsSection title="Icons" note="ui/desktop/Icons">
        <Panel>
          <div className="flex flex-wrap items-center gap-5 text-[var(--d-text-2)]">
            {ICONS.map((Icon, i) => (
              <Icon key={i} size={18} />
            ))}
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Nothing here, and not here yet" note="ui/desktop/Display, Skeletons">
        <Panel>
          <Empty title="Nothing here yet" body="Transactions you log show up here." />
        </Panel>
        <Panel flush className="overflow-hidden">
          <RowsSkeleton rows={3} />
        </Panel>
      </DsSection>
      <DsSection title="Rules">
        <Rules
          items={[
            {
              rule: 'Desktop defaults go in @layer components',
              why: 'pro.css is unlayered, so it beats every Tailwind utility. A default a utility should override must sit in a layer.',
            },
            {
              rule: 'Portal floating menus to the body',
              why: '.dark .card has a backdrop-filter, which traps position: fixed children and their z-index.',
            },
            {
              rule: 'The phone must not change',
              why: 'Desktop work in phone files is limited to inert hooks. How it looks on the computer goes in web.css or pro.css.',
            },
          ]}
        />
        <Unsettled
          items={[
            'Dialog sits beside Sheet as a second way to ask; sheets already become centred dialogs on the computer.',
            'The desktop skeleton shimmer is a gradient sweep, against the no-gradients rule.',
          ]}
        />
      </DsSection>
    </>
  )
}
