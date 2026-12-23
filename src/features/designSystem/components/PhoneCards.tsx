import { useState } from 'react'

import CategoryTile from '@/features/categories/components/CategoryTile'
import { IconArchive, IconTrash } from '@/shared/components/Icons'
import { MONEY_IN } from '@/shared/lib/tones'
import ActionList from '@/shared/ui/ActionList'
import AmountHero from '@/shared/ui/AmountHero'
import Card from '@/shared/ui/Card'
import Collapsible from '@/shared/ui/Collapsible'
import DetailRow from '@/shared/ui/DetailRow'
import Divider from '@/shared/ui/Divider'
import DragHandle from '@/shared/ui/DragHandle'
import InfoButton from '@/shared/ui/InfoButton'
import MiddleTruncate from '@/shared/ui/MiddleTruncate'
import RowChevron from '@/shared/ui/RowChevron'
import SectionHeading from '@/shared/ui/SectionHeading'
import SectionLabel from '@/shared/ui/SectionLabel'
import StatTrio from '@/shared/ui/StatTrio'
import SwipeRow from '@/shared/ui/SwipeRow'

import { DsSection, Lead, Rules, Specimen } from './Kit'

/* The design system's Cards and lists page: what a page is made of. */

const TILE_SIZES = [32, 36, 40, 48, 50] as const
const TILE_CAT = { name: 'Groceries', color: MONEY_IN }

export function Cards() {
  const [open, setOpen] = useState(false)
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
      <DsSection title="Rows" note="ui/RowChevron, DragHandle, SwipeRow, Collapsible, MiddleTruncate">
        <Card clip>
          <button type="button" className="row-press w-full flex items-center gap-3 px-4 py-3.5 text-left">
            <span className="flex-1 text-14 font-semibold">Opens something</span>
            <RowChevron />
          </button>
          <Divider inset="row" />
          <div className="flex items-center">
            <DragHandle name="this row" />
            <span className="flex-1 py-3.5 pl-2 text-14 font-semibold">Can be moved</span>
          </div>
          <Divider inset="row" />
          <SwipeRow label="Delete the example" onDelete={() => false}>
            <div className="px-4 py-3.5 text-14 font-semibold">Swipes left to delete</div>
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
          label={open ? 'Hide the rest' : 'Show the rest'}
          header={<span className="text-14 font-semibold">Opens in place</span>}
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
