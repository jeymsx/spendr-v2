import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { budgetTone } from '@/features/budget/components/BudgetMeter'
import { useTrips } from '@/features/tags/hooks/useTrips'
import { tagHeadline, tagSubline } from '@/features/tags/lib/tags'
import { IconHash, IconPlus } from '@/shared/components/Icons'
import { leaveThen } from '@/shared/lib/backGuard'
import { toDateInput } from '@/shared/lib/txDate'
import Card from '@/shared/ui/Card'
import Divider from '@/shared/ui/Divider'
import ListRow from '@/shared/ui/ListRow'
import ProgressBar from '@/shared/ui/ProgressBar'
import SectionLabel from '@/shared/ui/SectionLabel'
import TextButton from '@/shared/ui/TextButton'

import TagTile from './TagTile'
import TripSheet from './TripSheet'

/**
 * Trips on the Budget page: each with its own budget, apart from the month's
 * limits. With none yet it is one row, which is also how the first is made.
 */
export default function TripsSection() {
  const navigate = useNavigate()
  const trips = useTrips()
  const [making, setMaking] = useState(false)
  const today = toDateInput(new Date())

  return (
    <section className="mt-7">
      <div className="px-5 flex items-baseline justify-between gap-3">
        <SectionLabel inset="none" gap="loose">
          Trips
        </SectionLabel>
        {trips.length > 0 && (
          <TextButton size="sm" className="shrink-0" onClick={() => setMaking(true)}>
            New trip
          </TextButton>
        )}
      </div>
      <div className="px-5">
        <Card clip>
          {trips.length === 0 && (
            <ListRow
              tile={
                <TagTile>
                  <IconPlus size={18} />
                </TagTile>
              }
              title="Plan a trip"
              sub="Its own budget, apart from your limits"
              onClick={() => setMaking(true)}
            />
          )}
          {trips.map(({ tag, trip, net, money }, i) => {
            const share = money ? (net / money.budget) * 100 : 0
            return (
              <div key={tag}>
                <Link
                  to={`/tags/${encodeURIComponent(tag)}`}
                  className="press press-fade block px-4 py-3.5 active:bg-slate-50 dark:active:bg-white/[0.04]"
                >
                  <span className="flex items-center gap-3">
                    <TagTile>
                      <IconHash size={18} />
                    </TagTile>
                    <span className="flex-1 min-w-0">
                      <span className="flex items-baseline justify-between gap-3">
                        <span className="min-w-0 truncate text-14 font-semibold text-slate-800 dark:text-slate-100">
                          {tag}
                        </span>
                        <span
                          className={`shrink-0 text-13 font-semibold tabular-nums ${
                            money?.over ? 'text-red-500 dark:text-red-400' : 'text-slate-800 dark:text-white'
                          }`}
                        >
                          {tagHeadline(net, money)}
                        </span>
                      </span>
                      <span className="block mt-0.5 text-12 tabular-nums text-slate-500 dark:text-slate-400 truncate">
                        {tagSubline(net, money, trip, today) || 'No dates'}
                      </span>
                    </span>
                  </span>
                  {money && <ProgressBar className="mt-2.5" value={share} color={budgetTone(share).color} />}
                </Link>
                {i < trips.length - 1 && <Divider inset="row" />}
              </div>
            )
          })}
        </Card>
      </div>
      <TripSheet
        open={making}
        onClose={() => setMaking(false)}
        tag={null}
        onSaved={tag => leaveThen(() => navigate(`/tags/${encodeURIComponent(tag)}`))}
      />
    </section>
  )
}
