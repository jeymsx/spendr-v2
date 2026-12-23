import { useState } from 'react'

import { ACCENT_COLORS } from '@/features/settings/components/Shared'
import AmountInput from '@/shared/ui/AmountInput'
import Chip from '@/shared/ui/Chip'
import DateField from '@/shared/ui/DateField'
import Field from '@/shared/ui/Field'
import MoneyField from '@/shared/ui/MoneyField'
import PickSelect from '@/shared/ui/PickSelect'
import Rail from '@/shared/ui/Rail'
import RangePills from '@/shared/ui/RangePills'
import SearchField from '@/shared/ui/SearchField'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'
import SwatchRail from '@/shared/ui/SwatchRail'
import Switch from '@/shared/ui/Switch'

import { DsSection, Lead, Rules, Specimen } from './Kit'

/* The design system's Inputs page: everything you type into or choose with. */

const RANGES = [
  { key: '7d', label: '7D' },
  { key: '1m', label: '1M' },
  { key: '3m', label: '3M' },
  { key: 'all', label: 'All' },
]
const OFTEN = ['Daily', 'Weekly', 'Every 2 weeks', 'Twice a month', 'Monthly', 'Yearly']

export function Inputs() {
  const [seg, setSeg] = useState('week')
  const [range, setRange] = useState('1m')
  const [often, setOften] = useState('Monthly')
  const [month, setMonth] = useState('dec')
  const [on, setOn] = useState(true)
  const [amount, setAmount] = useState('169')
  const [fee, setFee] = useState('')
  const [find, setFind] = useState('')
  const [day, setDay] = useState('2026-12-24')
  const [color, setColor] = useState(ACCENT_COLORS[0].hex)
  return (
    <>
      <Lead>Every field is the same capsule at the same height, whether it holds text, a day or a choice.</Lead>
      <DsSection title="Amounts" note="ui/AmountInput, MoneyField">
        <Specimen label="The one a form is about" className="block">
          <AmountInput label="Amount" value={amount} onChange={e => setAmount(e.target.value.replace(/[^\d.]/g, ''))} />
        </Specimen>
        <Specimen label="One beside other fields" className="block">
          <MoneyField aria-label="Fee" value={fee} onChange={e => setFee(e.target.value)} placeholder="0.00" />
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Nothing sits above a form’s amount',
              why: 'It is the first thing you came to type. A choice that decides the whole form is asked before it, in the + menu.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Field" note="ui/Field, SearchField, DateField">
        <Specimen label="Default, hint, error, disabled" className="flex flex-col gap-4">
          <Field label="Name" placeholder="What was it" />
          <Field label="Note" hint="Shown under the field, muted." placeholder="Optional" />
          <Field label="Amount" error="Enter an amount above zero" defaultValue="0" />
          <Field label="Account" disabled defaultValue="Maya" />
        </Specimen>
        <Specimen label="A day, and a search" className="flex flex-col gap-4">
          <div>
            <SectionLabel inset="none" htmlFor="ds-day">
              Next due date
            </SectionLabel>
            <DateField id="ds-day" label="Next due date" value={day} onChange={setDay} />
          </div>
          <SearchField
            aria-label="Search the example"
            value={find}
            onChange={e => setFind(e.target.value)}
            onClear={() => setFind('')}
          />
        </Specimen>
      </DsSection>
      <DsSection title="Choosing one" note="ui/Segmented, Chip, RangePills, PickSelect">
        <Specimen label="Segmented" note="Two to four views of the same thing." className="block">
          <Segmented
            options={[
              { value: 'week', label: 'Week' },
              { value: 'month', label: 'Month' },
              { value: 'year', label: 'Year' },
            ]}
            value={seg}
            onChange={(v: string) => setSeg(v)}
          />
        </Specimen>
        <Specimen
          label="Chip"
          note="Filters, and longer or uneven choices. In a Rail when they run on."
          className="block"
        >
          <Rail className="gap-2 -mx-4 px-4 py-1">
            {OFTEN.map(o => (
              <Chip key={o} on={o === often} onClick={() => setOften(o)}>
                {o}
              </Chip>
            ))}
          </Rail>
        </Specimen>
        <Specimen label="RangePills" note="How far back a chart looks. Quieter, since the chart is the point.">
          <RangePills value={range} onChange={setRange} options={RANGES} />
        </Specimen>
        <Specimen label="PickSelect" note="A value in a row, from a longer list." className="block">
          <PickSelect
            aria-label="Month"
            value={month}
            onChange={e => setMonth(e.target.value)}
            options={[
              { value: 'dec', label: 'December 2026' },
              { value: 'nov', label: 'November 2026' },
            ]}
            className="w-full h-10 px-3 rounded-xl flex items-center justify-between text-14 text-left bg-white dark:bg-white/[0.05] border border-slate-200/80 dark:border-white/[0.09]"
          />
        </Specimen>
        <Specimen label="SwatchRail" note="A colour." className="block">
          <SwatchRail colors={ACCENT_COLORS.map(a => a.hex)} value={color} onChange={setColor} />
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Chosen is the accent, filled',
              why: 'There were a pale tint, a filled square and a filled capsule. One look never has to be read twice.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Switch" note="ui/Switch">
        <Specimen label="On, off, busy, disabled">
          <Switch label="Demo" on={on} onChange={setOn} />
          <Switch label="Off" on={false} onChange={() => {}} />
          <Switch label="Busy" on busy onChange={() => {}} />
          <Switch label="Disabled" on={false} disabled onChange={() => {}} />
        </Specimen>
        <Rules
          items={[
            {
              rule: 'The knob is --accent-knob, never white by hand',
              why: 'Graphite is a pale grey at night, and a white knob on it disappears.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}
