import { Link } from 'react-router-dom'

import { artUrl } from '@/features/recap/lib/assets'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { YEAR_TONES, yearBackground } from '@/features/recap/lib/year/yearTheme'
import { IconChevronRight } from '@/shared/components/Icons'

/*
 * The ways into the yearly Wrapped: a card on Home for the first two weeks of
 * January, while it is news, and a row on Insights for the rest of the year.
 * Both in the year's first colour and with its gift, so they read as the way
 * into that story - and none of the story's code comes with them, only the
 * small music module: the tap that opens the story is the one an iPhone lets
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
        style={{ background: yearBackground(TONE) }}
      >
        <img
          src={artUrl('gift', TONE.art, 0)}
          alt=""
          width={112}
          height={112}
          className="absolute right-2 top-2"
          draggable={false}
        />
        <span className="block text-13 font-semibold text-white/90">Your year in money</span>
        <span className="block text-56 font-bold leading-none tracking-[-0.05em] mt-1">{year}</span>
        <span className="block text-17 font-semibold mt-1.5">Your Wrapped is ready</span>
        <span
          className="mt-3 inline-flex items-center h-9 px-4 rounded-full bg-white text-14 font-semibold"
          style={{ color: TONE.ink }}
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
