import { useState } from 'react'

import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconSyncing } from '@/features/settings/components/Shared'
import { IconCheck, IconChevronLeft, IconPlus } from '@/shared/components/Icons'
import { monthOf } from '@/shared/lib/months'
import { CAVEAT, MONEY_IN, MONEY_OUT } from '@/shared/lib/tones'
import { toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import DetailRow from '@/shared/ui/DetailRow'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import Field from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import { LoadingPane } from '@/shared/ui/LoadingScreen'
import Menu, { anchorOf, MenuItem, MenuSep } from '@/shared/ui/Menu'
import MonthCalendar from '@/shared/ui/MonthCalendar'
import ProgressBar from '@/shared/ui/ProgressBar'
import RangeCalendar from '@/shared/ui/RangeCalendar'
import SectionHeading from '@/shared/ui/SectionHeading'
import SectionLabel from '@/shared/ui/SectionLabel'
import Segmented from '@/shared/ui/Segmented'
import Sheet from '@/shared/ui/Sheet'
import { SkeletonRow } from '@/shared/ui/Skeleton'
import Spinner, { Spin } from '@/shared/ui/Spinner'
import StatTrio from '@/shared/ui/StatTrio'
import Switch from '@/shared/ui/Switch'

import { DsSection, Lead, Rules, Specimen, Unsettled } from './Kit'

import type { MenuAnchor } from '@/shared/ui/Menu'

/*
 * The phone's primitives (src/components/ui), drawn live. Every example is
 * the real component with real props, so what is shown is what ships.
 */

const BUTTON_VARIANTS = ['primary', 'secondary', 'tint', 'outline', 'quiet', 'danger', 'dangerTint'] as const
const BUTTON_SIZES = ['xs', 'sm', 'md', 'lg'] as const
const SPINNER_SIZES = [12, 16, 24, 28, 32, 40] as const
const TILE_SIZES = [32, 36, 40, 48, 50] as const
const TILE_CAT = { name: 'Groceries', color: MONEY_IN }

export function Buttons() {
  return (
    <>
      <Lead>
        The variant owns colour, shape, press and disabled. className is for where the button sits, never how it looks:
        a missing look is a missing variant.
      </Lead>
      <DsSection title="Button" note="ui/Button">
        <Specimen label="Variants">
          {BUTTON_VARIANTS.map(v => (
            <Button key={v} variant={v} className="px-5">
              {v}
            </Button>
          ))}
        </Specimen>
        <Specimen label="Sizes" note="36, 40, 44 and 48px tall. md is the default and the minimum touch target.">
          {BUTTON_SIZES.map(s => (
            <Button key={s} size={s} className="px-5">
              {s}
            </Button>
          ))}
        </Specimen>
        <Specimen label="States">
          <Button loading className="px-5">
            Saving
          </Button>
          <Button disabled className="px-5">
            Disabled
          </Button>
        </Specimen>
        <Specimen label="A pair" note="The page’s action and its companion, side by side, block.">
          <div className="flex gap-3 w-full">
            <Button variant="secondary" className="flex-1">
              Cancel
            </Button>
            <Button className="flex-[2]">Save</Button>
          </div>
        </Specimen>
      </DsSection>
      <DsSection title="IconButton" note="ui/IconButton">
        <Specimen label="Variants" note="label is required: it is the name a screen reader says.">
          <IconButton label="Back">
            <IconChevronLeft />
          </IconButton>
          <IconButton label="Add" variant="primary">
            <IconPlus />
          </IconButton>
          <IconButton label="Done" variant="tint">
            <IconCheck />
          </IconButton>
          <IconButton label="Add" variant="plain">
            <IconPlus />
          </IconButton>
        </Specimen>
      </DsSection>
      <DsSection title="Rules">
        <Rules
          items={[
            {
              rule: 'One primary per screen',
              why: 'The accent says “this is what the screen is for”. Two of them say nothing.',
            },
            {
              rule: 'Delete is dangerTint beside something more important',
              why: 'The full red is for the confirm step, not the first tap.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

export function Cards() {
  return (
    <>
      <Lead>Lists are cards: a heading, then one card with hairline-separated rows. Never a flat full-bleed list.</Lead>
      <div className="mb-8">
        <SectionHeading subtitle="This month" actionLabel="See all" actionTo="/design-system/cards">
          Recent
        </SectionHeading>
        <Card clip className="mx-5">
          <DetailRow label="Groceries" value="₱2,480.00" />
          <Divider inset="row" />
          <DetailRow label="Grab" value="₱312.00" />
          <Divider inset="row" />
          <DetailRow label="Refund" value="+₱150.00" tone="text-emerald-600 dark:text-emerald-400" isLast />
        </Card>
      </div>
      <DsSection title="Card" note="ui/Card">
        <Specimen label="Surfaces and radii" className="grid grid-cols-2 gap-3">
          <Card padding="md">
            <p className="text-13 font-semibold">raised, 2xl</p>
          </Card>
          <Card padding="md" radius="3xl">
            <p className="text-13 font-semibold">raised, 3xl</p>
          </Card>
          <Card padding="md" surface="recessed">
            <p className="text-13 font-semibold">recessed</p>
          </Card>
          <Card as="button" padding="md" interactive>
            <p className="text-13 font-semibold">interactive</p>
          </Card>
        </Specimen>
      </DsSection>
      <DsSection title="Category tile" note="features/categories CategoryTile">
        <Specimen
          label="32, 36, 40, 48 and 50px"
          note="A row's tile is 40. No category draws the fallback grey; dim fades one that is gone."
          className="flex flex-wrap items-center gap-3"
        >
          {TILE_SIZES.map(size => (
            <CategoryTile key={size} cat={TILE_CAT} size={size} glyph={Math.round(size / 2)} />
          ))}
          <CategoryTile cat={null} />
          <CategoryTile cat={TILE_CAT} dim={0.7} />
        </Specimen>
      </DsSection>
      <DsSection title="Headings">
        <Specimen
          label="SectionHeading and SectionLabel"
          note="A 16px h2 names a part of the screen; the 12px label captions a field or card."
        >
          <div className="w-full">
            <SectionHeading inset="none">Budget</SectionHeading>
            <SectionLabel inset="none" hint="One sentence for what the screen does not show.">
              Monthly limit
            </SectionLabel>
          </div>
        </Specimen>
      </DsSection>
      <DsSection title="Stat trio" note="ui/StatTrio">
        <Card padding="md">
          <StatTrio
            items={[
              { label: 'Spent', value: '₱18,240' },
              { label: 'Left', value: '₱6,760', tone: 'text-emerald-600 dark:text-emerald-400' },
              { label: 'Days', value: '12' },
            ]}
          />
        </Card>
      </DsSection>
    </>
  )
}

export function Inputs() {
  const [seg, setSeg] = useState('week')
  const [on, setOn] = useState(true)
  return (
    <>
      <Lead>Every field is the same capsule at the same height, whether it holds text, a select or a picker.</Lead>
      <DsSection title="Field" note="ui/Field">
        <Specimen label="Default, hint, error, disabled" className="flex flex-col gap-4">
          <Field label="Name" placeholder="What was it" />
          <Field label="Note" hint="Shown under the field, muted." placeholder="Optional" />
          <Field label="Amount" error="Enter an amount above zero" defaultValue="0" />
          <Field label="Account" disabled defaultValue="Maya" />
        </Specimen>
      </DsSection>
      <DsSection title="Segmented" note="ui/Segmented">
        <Specimen label="Three options" className="block">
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
      </DsSection>
      <DsSection title="Switch" note="ui/Switch">
        <Specimen label="On, off, busy, disabled">
          <Switch label="Demo" on={on} onChange={setOn} />
          <Switch label="Off" on={false} onChange={() => {}} />
          <Switch label="Busy" on busy onChange={() => {}} />
          <Switch label="Disabled" on={false} disabled onChange={() => {}} />
        </Specimen>
      </DsSection>
      <DsSection title="Where the code disagrees">
        <Unsettled
          items={[
            'Five switches, two segmented controls (plus the computer’s), two search fields.',
            'Three different selected-chip styles, and both a text tick and an SVG tick.',
          ]}
        />
      </DsSection>
    </>
  )
}

export function Feedback() {
  return (
    <>
      <Lead>Loading looks like what is coming. Empty says what to do next. Progress reveals, it does not jump.</Lead>
      <DsSection title="Empty state" note="ui/EmptyState">
        <Specimen label="A first-time empty, and a done empty" className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <EmptyState
            art="receipt"
            title="No transactions yet"
            body="Log your first one with the plus button."
            size="sm"
          />
          <EmptyState art="trophy" tone="good" title="All caught up" size="sm" />
        </Specimen>
      </DsSection>
      <DsSection title="Progress" note="ui/ProgressBar">
        <Card padding="md" className="flex flex-col gap-3">
          <ProgressBar value={32} fillClass="bg-primary" />
          <ProgressBar value={78} color={CAVEAT} />
          <ProgressBar value={112} color={MONEY_OUT} />
        </Card>
      </DsSection>
      <DsSection title="Loading" note="ui/Skeleton">
        <Card clip>
          <SkeletonRow />
          <Divider inset="row" />
          <SkeletonRow lines={1} />
        </Card>
        <Rules
          items={[
            {
              rule: 'Skeletons are the size of what they replace',
              why: 'Same row heights, same card sizes, so nothing moves when the data lands.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Spinner" note="ui/Spinner">
        <Specimen label="Tones" note="primary on a page, white on the accent, current follows the text.">
          <Spinner />
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary">
            <Spinner tone="white" />
          </span>
          <span className="inline-flex items-center gap-2 text-13 font-semibold text-slate-500 dark:text-slate-400">
            <Spinner tone="current" />
            Saving
          </span>
          <Spin className="inline-flex text-primary">
            <IconSyncing size={16} />
          </Spin>
        </Specimen>
        <Specimen label="Sizes" note="12, 16, 24, 28, 32 and 40px. The 12px ring is a 1px line.">
          {SPINNER_SIZES.map(s => (
            <Spinner key={s} size={s} />
          ))}
        </Specimen>
      </DsSection>
      <DsSection title="Loading screen" note="ui/LoadingScreen">
        <Specimen
          label="LoadingPane"
          note="Part of a screen: a 28px ring in a box sized like what is coming. LoadingScreen is the same at 32px, filling the screen on the page ground."
          className="block"
        >
          <Card clip>
            <LoadingPane className="py-10" />
          </Card>
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Spinners keep turning under Reduce motion',
              why: 'A still ring reads as frozen; the turn is the only sign the app has not hung.',
            },
            {
              rule: 'A skeleton when the shape is known',
              why: 'A spinner says “wait”; a skeleton also says what is coming, and nothing jumps when it lands.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

export function Sheets() {
  const today = toDateInput(new Date())
  const [open, setOpen] = useState(false)
  const [menu, setMenu] = useState<MenuAnchor | null>(null)
  const [month, setMonth] = useState(monthOf(today))
  const [day, setDay] = useState<string | null>(`${monthOf(today)}-09`)
  const [range, setRange] = useState({ from: `${monthOf(today)}-08`, to: `${monthOf(today)}-19` })
  return (
    <>
      <Lead>
        Short tasks open in a sheet, never a new page. On the computer the same sheet becomes a centred dialog. Sheet
        owns the dialog role, Escape, the focus trap, scroll lock and dragging it away.
      </Lead>
      <DsSection title="Sheet" note="ui/Sheet">
        <Specimen label="Open one">
          <Button className="px-5" onClick={() => setOpen(true)}>
            Open a sheet
          </Button>
        </Specimen>
        <Rules
          items={[
            {
              rule: 'A sheet with unsaved input resists being dismissed',
              why: 'unsavedChanges asks “Discard changes?” before a drag, the scrim or Back can lose what was typed.',
            },
            {
              rule: 'Not dismissible while saving',
              why: 'A sheet writing a transaction must not vanish from under the write.',
            },
            {
              rule: 'The rows of a list go straight on the sheet, in SheetList',
              why: 'A sheet is already a card. A card inside it draws every edge twice.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Menu" note="ui/Menu">
        <Specimen label="A few actions, out of the button">
          <Button variant="secondary" className="px-5" onClick={e => setMenu(anchorOf(e.currentTarget))}>
            Open a menu
          </Button>
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Up to about six actions, a word or two each',
              why: 'Anything to read, search, sort or fill in is a sheet.',
            },
            { rule: 'What cannot be undone is last, red, after the one hairline', why: 'It is never next to a habit.' },
          ]}
        />
      </DsSection>
      <Menu at={menu} onClose={() => setMenu(null)} label="Example" align="start">
        <MenuItem icon={<IconCheck size={18} />} onSelect={() => {}}>
          Mark as done
        </MenuItem>
        <MenuItem icon={<IconPlus size={18} />} onSelect={() => {}}>
          Add another
        </MenuItem>
        <MenuSep />
        <MenuItem danger onSelect={() => {}}>
          Delete
        </MenuItem>
      </Menu>
      <DsSection title="Calendar" note="ui/MonthCalendar, ui/RangeCalendar">
        <Specimen label="A month, one day picked">
          <MonthCalendar
            className="w-full"
            month={month}
            onMonth={setMonth}
            today={today}
            picked={day}
            onDay={setDay}
            markRoom="h-1.5"
            dayOf={date =>
              Number(date.slice(8)) % 3 === 0
                ? { mark: <span className="w-[5px] h-[5px] rounded-full bg-slate-300 dark:bg-slate-600" /> }
                : null
            }
          />
        </Specimen>
        <Specimen label="A stretch of days">
          <RangeCalendar className="w-full" value={range} onChange={setRange} />
        </Specimen>
        <Rules
          items={[
            { rule: 'No lines and no box', why: 'The numbers already line up; ruling them draws the grid twice.' },
            {
              rule: 'One thing in a cell',
              why: 'A picture stands in for its number. One over the other made every busy day a stack.',
            },
          ]}
        />
      </DsSection>
      <Sheet
        open={open}
        onClose={() => setOpen(false)}
        title="Rename category"
        footer={
          <div className="flex gap-3">
            <Button variant="secondary" className="flex-1" onClick={() => setOpen(false)}>
              Cancel
            </Button>
            <Button className="flex-[2]" onClick={() => setOpen(false)}>
              Save
            </Button>
          </div>
        }
      >
        <Field label="Name" defaultValue="Groceries" />
      </Sheet>
    </>
  )
}
