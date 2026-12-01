import { useState } from 'react'
import Btn from '../../web/ui/Button'
import Panel from '../../web/ui/Panel'
import Dialog from '../../web/ui/Dialog'
import Popover, { MenuItem, MenuSep } from '../../web/ui/Popover'
import { Segmented, Tabs } from '../../web/ui/controls'
import { Empty, Progress, Stat } from '../../web/ui/display'
import { DsSection, Lead, Rules, Unsettled } from './kit'

/*
 * The computer's own primitives (src/web/ui), drawn live. Imported only by
 * the desktop's design-system page: their styles (pro.css) load with the
 * desktop bundle and nowhere else.
 */

const BTN_VARIANTS = /** @type {const} */ (['primary', 'secondary', 'tint', 'ghost', 'danger'])

export default function DesktopKit() {
  const [seg, setSeg] = useState('month')
  const [tab, setTab] = useState('all')
  const [dialog, setDialog] = useState(false)
  return (
    <>
      <Lead>
        The computer draws its own pages from these, with pro.css’s --d-* tokens. Phone pages shown on the computer
        (in PhonePage or RouteDrawer) keep their own primitives, restyled by web.css.
      </Lead>
      <DsSection title="Btn" note="web/ui/Button">
        <Panel className="mb-3">
          <div className="flex flex-wrap items-center gap-2">
            {BTN_VARIANTS.map(v => <Btn key={v} variant={v}>{v}</Btn>)}
          </div>
          <div className="flex flex-wrap items-center gap-2 mt-3">
            <Btn size="sm">Small</Btn>
            <Btn>Medium</Btn>
            <Btn size="lg">Large</Btn>
            <Btn disabled>Disabled</Btn>
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Panel" note="web/ui/Panel">
        <Panel title="Spending" meta="This month" actions={<Btn size="sm" variant="ghost">See all</Btn>} className="mb-3">
          <div className="grid grid-cols-3 gap-4">
            <Stat label="Spent" value="₱18,240" />
            <Stat label="Income" value="₱42,000" tone="pos" />
            <Stat label="Left" value="₱6,760" />
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Controls" note="web/ui/controls">
        <Panel className="mb-3">
          <div className="flex flex-col items-start gap-4">
            <Segmented label="Period" value={seg} onChange={setSeg}
              options={[{ value: 'week', label: 'Week' }, { value: 'month', label: 'Month' }, { value: 'year', label: 'Year' }]} />
            <Tabs label="Kind" value={tab} onChange={setTab}
              tabs={[{ value: 'all', label: 'All' }, { value: 'out', label: 'Spending' }, { value: 'in', label: 'Income' }]} />
            <div className="w-64"><Progress value={64} label="Budget used" /></div>
          </div>
        </Panel>
      </DsSection>
      <DsSection title="Menus and dialogs" note="web/ui/Popover, Dialog">
        <Panel className="mb-3">
          <div className="flex flex-wrap items-center gap-2">
            <Popover role="menu" width={220} label="More" trigger={<Btn>Open a menu</Btn>}>
              <MenuItem onSelect={() => {}}>Edit</MenuItem>
              <MenuItem onSelect={() => {}}>Duplicate</MenuItem>
              <MenuSep />
              <MenuItem danger onSelect={() => {}}>Delete</MenuItem>
            </Popover>
            <Btn onClick={() => setDialog(true)}>Open a dialog</Btn>
          </div>
        </Panel>
        <Dialog open={dialog} onClose={() => setDialog(false)} title="Delete this account?"
          actions={<><Btn onClick={() => setDialog(false)}>Cancel</Btn><Btn variant="danger" onClick={() => setDialog(false)}>Delete</Btn></>}>
          <p>Its transactions stay in Recently deleted for 30 days.</p>
        </Dialog>
      </DsSection>
      <DsSection title="Empty" note="web/ui/display">
        <Panel className="mb-3">
          <Empty title="Nothing here yet" body="Transactions you log show up here." />
        </Panel>
      </DsSection>
      <DsSection title="Rules">
        <Rules items={[
          { rule: 'Desktop defaults go in @layer components', why: 'pro.css is unlayered, so it beats every Tailwind utility. A default a utility should override must sit in a layer.' },
          { rule: 'Portal floating menus to the body', why: '.dark .card has a backdrop-filter, which traps position: fixed children and their z-index.' },
          { rule: 'The phone must not change', why: 'Desktop work in phone files is limited to inert hooks. How it looks on the computer goes in web.css or pro.css.' },
        ]} />
        <Unsettled items={[
          'Dialog sits beside Sheet as a second way to ask; sheets already become centred dialogs on the computer.',
          'The desktop skeleton shimmer is a gradient sweep, against the no-gradients rule.',
        ]} />
      </DsSection>
    </>
  )
}
