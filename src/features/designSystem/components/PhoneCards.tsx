import { useState } from 'react'

import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconArchive, IconTrash } from '@/shared/components/Icons'
import { MONEY_IN } from '@/shared/lib/tones'
import ActionList from '@/shared/ui/ActionList'
import AmountHero from '@/shared/ui/AmountHero'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import Collapsible from '@/shared/ui/Collapsible'
import Count from '@/shared/ui/Count'
import DetailRow from '@/shared/ui/DetailRow'
import Divider from '@/shared/ui/Divider'
import DragHandle from '@/shared/ui/DragHandle'
import InfoButton from '@/shared/ui/InfoButton'
import ListRow from '@/shared/ui/ListRow'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'
import RowChevron from '@/shared/ui/RowChevron'
import RowWords from '@/shared/ui/RowWords'
import SectionHeading from '@/shared/ui/SectionHeading'
import SectionLabel from '@/shared/ui/SectionLabel'
import StatTrio from '@/shared/ui/StatTrio'
import SwipeRow from '@/shared/ui/SwipeRow'
import Switch from '@/shared/ui/Switch'
import Tag from '@/shared/ui/Tag'

import { DsSection, Lead, Rules, Specimen } from './Kit'

/* The design system's Cards and lists page: what a page is made of. */

const TILE_SIZES = [32, 36, 40, 48, 50] as const
const NOTHING = () => {}
const TILE_CAT = { name: 'Groceries', color: MONEY_IN }

export function Cards() {
  const [open, setOpen] = useState(false)
  const [picked, setPicked] = useState(1)
  const [on, setOn] = useState(true)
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
      <DsSection title="Rows" note="ui/ListRow">
        <Specimen
          label="What a row says"
          note="64px with a tile or a second line, 48px for one line of words."
          className="block"
        >
          <Card clip>
            <ListRow
              tile={<CategoryTile cat={TILE_CAT} />}
              title="Groceries"
              sub="BPI Savings"
              value="−₱2,480.00"
              valueTone="out"
              note="Dec 24"
              onClick={NOTHING}
              line
            />
            <ListRow
              tile={<CategoryTile cat={TILE_CAT} />}
              title="Rent"
              tag={<Tag tone="warn">Due today</Tag>}
              sub="Monthly"
              value="₱12,000.00"
              onClick={NOTHING}
              opens
              line
            />
            <ListRow
              tile={<CategoryTile cat={TILE_CAT} />}
              title="Its figure is never cut, so a long name gives way"
              sub="And the line under it keeps the whole width"
              value="₱1,234,567.89"
              onClick={NOTHING}
              line
            />
            <ListRow
              icon={<IconArchive size={20} />}
              title="An icon, and one line"
              value="12"
              valueTone="quiet"
              onClick={NOTHING}
              opens
              line
            />
            <ListRow title="A figure with more to say" value="₱4,583.00" note="of ₱6,000" line />
            <ListRow title="Only words" onClick={NOTHING} opens />
          </Card>
        </Specimen>
        <Specimen label="Its states" note="Press one. Hold Tab to see the ring." className="block">
          <Card clip>
            <ListRow title="At rest" sub="Dims under a thumb, tints under a mouse" onClick={NOTHING} opens line />
            <ListRow title="Not chosen" sub="Tap to choose" picked={picked === 0} onClick={() => setPicked(0)} line />
            <ListRow
              title="Chosen"
              sub="The tick’s room is always kept"
              picked={picked === 1}
              onClick={() => setPicked(1)}
              line
            />
            <ListRow title="Working on it" sub="Cannot be pressed twice" onClick={NOTHING} busy line />
            <ListRow title="Cannot be used" sub="40%" onClick={NOTHING} disabled line />
            <ListRow title="Over and done" sub="50%" onClick={NOTHING} dim line />
            <ListRow title="Nothing to press" sub="Words, so it answers nothing" />
          </Card>
        </Specimen>
        <Specimen label="More than one thing to press" note="Pressing one does not press the other." className="block">
          <Card clip>
            <ListRow
              title="Electricity"
              sub="Due Dec 28"
              value="₱3,120.00"
              onClick={NOTHING}
              action={
                <Button size="xs" variant="tint" className="px-4">
                  Pay
                </Button>
              }
              line
            />
            <ListRow
              title="Tags"
              sub="A row can hold a switch"
              right={<Switch on={on} label="Show tags" onChange={setOn} />}
            />
          </Card>
        </Specimen>
        <Rules
          items={[
            {
              rule: 'Every list is made of ListRow',
              why: 'There were 35 by hand. Rows of one shape ran from 60 to 82px, and Home stacks three lists where it showed.',
            },
            {
              rule: 'Two heights, and names in one place',
              why: '64 or 48px. Whatever the tile, a name starts 68px in and so does the hairline under it.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="Tags and counts" note="ui/Tag, ui/Count">
        <Specimen label="Tones" className="flex flex-wrap items-center gap-2">
          <Tag>Paused</Tag>
          <Tag tone="accent">New</Tag>
          <Tag tone="good">Paid</Tag>
          <Tag tone="warn">Due today</Tag>
          <Tag tone="bad">Overdue</Tag>
        </Specimen>
        <Specimen
          label="On its own"
          note="28px, under a heading or in a corner."
          className="flex flex-wrap items-center gap-2"
        >
          <Tag size="lg" tone="bad">
            Expense
          </Tag>
          <Tag size="lg" tone="good">
            Income
          </Tag>
          <Tag size="lg" tone="accent">
            Transfer
          </Tag>
        </Specimen>
        <Specimen label="A count" note="18px, and never more than 9+." className="flex flex-wrap items-center gap-3">
          <Count n={3} />
          <Count n={12} />
          <span className="h-9 px-4 rounded-full bg-primary text-on-primary inline-flex items-center gap-2 text-13 font-semibold">
            Filter <Count n={2} tone="onAccent" />
          </span>
        </Specimen>
        <Rules
          items={[
            {
              rule: 'A tag is 20px, the line of a row’s name',
              why: 'So a row with one is no taller than the row without. There were 22, from 16 to 24px.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="What a row can do" note="ui/RowChevron, DragHandle, SwipeRow, Collapsible, MiddleTruncate">
        <Card clip>
          <div className="flex items-center gap-3 px-4 min-h-12">
            <span className="flex-1 text-14 font-semibold">Opens something</span>
            <RowChevron />
          </div>
          <Divider inset="row" />
          <div className="flex items-center">
            <DragHandle name="this row" />
            <span className="flex-1 py-3.5 pl-2 text-14 font-semibold">Can be moved</span>
          </div>
          <Divider inset="row" />
          <SwipeRow label="Delete the example" onDelete={() => false}>
            <ListRow title="Swipes left to delete" />
          </SwipeRow>
          <Divider inset="row" />
          <div className="px-4 py-3.5">
            <MiddleTruncate
              text="A very long name whose end matters as much as its start 4821"
              className="text-14 font-semibold"
            />
          </div>
        </Card>
        <Collapsible
          open={open}
          onToggle={() => setOpen(!open)}
          header={
            <RowWords
              title="Opens in place"
              tag={<Tag tone="good">Paid</Tag>}
              sub="Its head is RowWords"
              value="₱9,240.00"
            />
          }
        >
          <div className="px-4 pb-4 text-13 text-slate-500 dark:text-slate-400">
            Its height is the one thing that may animate, because everything under it has to move.
          </div>
        </Collapsible>
        <Rules
          items={[
            {
              rule: 'A chevron means it opens something',
              why: 'A row that acts in place, or does nothing, has none. It is always RowChevron.',
            },
            {
              rule: 'Holding or swiping a row is a shortcut',
              why: 'Everything it does is somewhere you can see as well.',
            },
          ]}
        />
      </DsSection>
      <DsSection title="The end of a page" note="ui/ActionList">
        <ActionList
          note="Keeps its history and takes it off the list."
          actions={[
            { label: 'Archive goal', icon: <IconArchive size={18} />, onSelect: () => {} },
            { label: 'Delete goal', icon: <IconTrash size={18} />, danger: true, onSelect: () => {} },
          ]}
        />
        <Rules
          items={[
            {
              rule: 'A page about one thing ends with what can be done to it',
              why: 'Archive, then delete in red. A form puts Delete in its title bar instead.',
            },
          ]}
        />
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
      <DsSection title="Headings" note="ui/SectionHeading, SectionLabel, InfoButton">
        <Specimen
          label="A heading, and a label"
          note="A 16px h2 names a part of the screen; the 12px label captions a field or card."
        >
          <div className="w-full">
            <SectionHeading inset="none">Budget</SectionHeading>
            <SectionLabel inset="none" hint="One sentence for what the screen does not show.">
              Monthly limit
            </SectionLabel>
          </div>
        </Specimen>
        <Specimen label="What it means" note="Only where the words on the screen cannot say it.">
          <InfoButton title="Safe to spend">What is left of your budget, shared over the days left.</InfoButton>
        </Specimen>
      </DsSection>
      <DsSection title="Figures" note="ui/AmountHero, StatTrio">
        <Specimen label="The one a page is about" className="block">
          <AmountHero sub="Left to pay">₱3,625.00</AmountHero>
        </Specimen>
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
