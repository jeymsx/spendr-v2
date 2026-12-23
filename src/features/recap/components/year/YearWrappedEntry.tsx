import { Link } from 'react-router-dom'

import { artUrl } from '@/features/recap/lib/assets'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { YEAR_GROUND, YEAR_GROUND_IMAGE, YEAR_TONES, yearBackground } from '@/features/recap/lib/year/yearTheme'
import { IconChevronRight } from '@/shared/components/Icons'

/*
 * The ways into the yearly Wrapped: a card on Home for the first two weeks of
 * January, while it is news, and a row on Insights for the rest of the year.
 * The card stands on the picture the pop-up and the cards to share do; the
 * row, too low for it, is in the year's first colour with its gift. None of
 * the story's code comes with them, only the small music module: the tap that opens the story is the one an iPhone lets
 * start its sound (yearMusic.ts).
 */

const TONE = YEAR_TONES.intro

export interface YearWrappedCardProps {
  year: number
  className?: string
}

export function YearWrappedCard({ year, className = '' }: YearWrappedCardProps) {
  return (
    <div className={className}>
      <Link
        to={`/wrapped/${year}`}
        onClick={primeYearMusic}
        className="press relative isolate overflow-hidden rounded-3xl block p-5 min-h-[168px] text-white"
        style={{ backgroundColor: YEAR_GROUND }}
      >
        {/* The foot of the picture: dark on the left, under the words, and its disc on the right. */}
        <img
          src={YEAR_GROUND_IMAGE}
          alt=""
          className="absolute inset-0 -z-10 h-full w-full object-cover object-[50%_82%]"
          draggable={false}
        />
        <span className="block text-56 font-semibold leading-none tracking-tighter">{year}</span>
        <span className="block text-17 font-semibold mt-1.5">Your Wrapped is ready</span>
        <span
          className="mt-3 inline-flex items-center h-9 px-4 rounded-full bg-white text-14 font-semibold"
          style={{ color: YEAR_GROUND }}
        >
          Watch it
        </span>
      </Link>
    </div>
  )
}

export interface YearWrappedLinkProps {
  year: number
}

export function YearWrappedLink({ year }: YearWrappedLinkProps) {
  return (
    <div className="px-5">
      <Link
        to={`/wrapped/${year}`}
        onClick={primeYearMusic}
        className="press relative isolate overflow-hidden rounded-2xl flex items-center gap-3 pl-2 pr-4 h-16 text-white"
        style={{ background: yearBackground(TONE) }}
      >
        <img src={artUrl('gift', TONE.art, 0)} alt="" width={48} height={48} className="shrink-0" draggable={false} />
        <span className="min-w-0 flex-1 flex flex-col">
          <span className="text-15 font-semibold truncate">{year} Wrapped</span>
          <span className="text-12 truncate text-white/90">Your year, and your plan for {year + 1}</span>
        </span>
        <span className="shrink-0" aria-hidden="true">
          <IconChevronRight size={16} strokeWidth="2.2" />
        </span>
      </Link>
    </div>
  )
}
