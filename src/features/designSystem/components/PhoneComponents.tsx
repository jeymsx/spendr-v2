import { useState } from 'react'

import { IconSyncing } from '@/features/settings/components/Shared'
import { IconCheck, IconChevronLeft, IconPlus } from '@/shared/components/Icons'
import { fmt } from '@/shared/lib/money/money'
import { monthOf } from '@/shared/lib/months'
import { CAVEAT, MONEY_OUT } from '@/shared/lib/tones'
import { toDateInput } from '@/shared/lib/txDate'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import EmptyState from '@/shared/ui/EmptyState'
import Field from '@/shared/ui/Field'
import IconButton from '@/shared/ui/IconButton'
import ListRow from '@/shared/ui/ListRow'
import { LoadingPane } from '@/shared/ui/LoadingScreen'
import Menu, { anchorOf, MenuItem, MenuSep } from '@/shared/ui/Menu'
import MonthCalendar from '@/shared/ui/MonthCalendar'
import ProgressBar from '@/shared/ui/ProgressBar'
import RangeCalendar from '@/shared/ui/RangeCalendar'
import RollingNumber from '@/shared/ui/RollingNumber'
import Sheet from '@/shared/ui/Sheet'
import SheetList from '@/shared/ui/SheetList'
import { SkeletonRow } from '@/shared/ui/Skeleton'
import Spinner, { Spin } from '@/shared/ui/Spinner'
import SteadyLabel from '@/shared/ui/SteadyLabel'
import StepBar from '@/shared/ui/StepBar'
import TextButton from '@/shared/ui/TextButton'

import { DsSection, Lead, Rules, Specimen } from './Kit'

import type { MenuAnchor } from '@/shared/ui/Menu'

/*
 * The phone's primitives (src/shared/ui), drawn live. Every example is the
 * real component with real props, so what is shown is what ships. Cards and
 * lists are in PhoneCards.tsx, inputs in PhoneInputs.tsx.
 */

const BUTTON_VARIANTS = ['primary', 'secondary', 'tint', 'outline', 'quiet', 'danger', 'dangerTint'] as const
const BUTTON_SIZES = ['xs', 'sm', 'md', 'lg'] as const
const SPINNER_SIZES = [12, 16, 24, 28, 32, 40] as const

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
      <DsSection title="SteadyLabel" note="ui/SteadyLabel">
        <Specimen label="Press it" note="As wide as the longest thing it may say, so what stands beside it stays put.">
          <SteadyDemo />
        </Specimen>
      </DsSection>
      <DsSection title="TextButton" note="ui/TextButton">
        <Specimen
          label="Words you press"
          note="For the small thing beside a heading or under a list. Drawn as words, touched at 44px."
        >
          <TextButton>Show all 12</TextButton>
          <TextButton tone="quiet">Hide archived</TextButton>
          <TextButton tone="danger">Delete account</TextButton>
          <TextButton disabled>Cannot be used</TextButton>
        </Specimen>
        <Specimen label="In a sentence" className="block">
          <p className="text-13 text-slate-500 dark:text-slate-400">
            It takes the sentence’s own size. <TextButton size="inherit">Like this</TextButton>
          </p>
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
            {
              rule: 'Words on the accent are text-on-primary',
              why: 'Never white: Graphite is a pale grey at night, and white on it cannot be read.',
            },
            {
              rule: 'A button in work keeps its words’ place',
              why: 'loading swaps in the spinner without changing the width, so nothing beside it moves.',
            },
          ]}
        />
      </DsSection>
    </>
  )
}

const pesos = (v: number) => fmt(v)

export function Feedback() {
  const [figure, setFigure] = useState(3625)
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
      <DsSection title="Steps" note="ui/StepBar">
        <Specimen
          label="How far through"
          note="Bars, not dots that stretch: nothing changes width."
          className="flex flex-col gap-4"
        >
          <StepBar at={0} count={4} label="First step" className="w-32" />
          <StepBar at={2} count={4} label="Third step" className="w-32" />
        </Specimen>
      </DsSection>
      <DsSection title="A figure that changes" note="ui/RollingNumber">
        <Specimen label="Counts to its new value" note="Only when the same figure changes, never on arrival.">
          <RollingNumber id="ds" value={figure} format={pesos} className="text-22 font-bold" />
          <Button
            size="sm"
            variant="secondary"
            className="px-4"
            onClick={() => setFigure(f => (f > 9000 ? 3625 : f + 2758))}
          >
            Change it
          </Button>
        </Specimen>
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
        <Specimen
          label="Tones"
          note="primary on a page, white on a photo, current follows the text it is beside, on the accent too."
        >
          <Spinner />
          <span className="inline-flex items-center justify-center w-10 h-10 rounded-full bg-primary">
            <Spinner tone="current" />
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
  const [list, setList] = useState(false)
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
            Open a form
          </Button>
          <Button variant="secondary" className="px-5" onClick={() => setList(true)}>
            Open a list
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
      <Sheet open={list} onClose={() => setList(false)} title="Move to">
        <SheetList>
          {['Money', 'Ideas', 'Shopping'].map(name => (
            <ListRow key={name} title={name} onClick={() => setList(false)} />
          ))}
        </SheetList>
      </Sheet>
    </>
  )
}

/** A button that says it is busy for a moment, beside one that must not move. */
function SteadyDemo() {
  const [busy, setBusy] = useState(false)
  const press = () => {
    setBusy(true)
    setTimeout(() => setBusy(false), 1200)
  }
  return (
    <>
      <Button size="sm" className="px-4" onClick={press} disabled={busy}>
        <SteadyLabel of={['Delete', 'Deleting…']} now={busy ? 'Deleting…' : 'Delete'} />
      </Button>
      <Button size="sm" variant="secondary" className="px-4">
        Cancel
      </Button>
    </>
  )
}
