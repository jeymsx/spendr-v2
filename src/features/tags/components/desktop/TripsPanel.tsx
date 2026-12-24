import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import TripSheet from '@/features/tags/components/TripSheet'
import { useTrips } from '@/features/tags/hooks/useTrips'
import { tagHeadline, tagSubline } from '@/features/tags/lib/tags'
import { leaveThen } from '@/shared/lib/backGuard'
import { toDateInput } from '@/shared/lib/txDate'
import Btn from '@/shared/ui/desktop/Button'
import { Empty, Progress } from '@/shared/ui/desktop/Display'
import { IPlus } from '@/shared/ui/desktop/Icons'
import Panel from '@/shared/ui/desktop/Panel'

/** Trips on the computer's Budget page (the phone's is ../TripsSection.tsx). */
export default function TripsPanel({ className = '' }: { className?: string }) {
  const navigate = useNavigate()
  const trips = useTrips()
  const [making, setMaking] = useState(false)
  const today = toDateInput(new Date())
  const add = (
    <Btn size="sm" icon={<IPlus size={14} />} onClick={() => setMaking(true)}>
      New trip
    </Btn>
  )

  return (
    <>
      <Panel className={className} title="Trips" actions={trips.length > 0 ? add : undefined} flush>
        {trips.length === 0 ? (
          <Empty
            size="sm"
            art="gauge"
            title="No trips yet"
            body="A trip has its own budget, apart from your limits."
            action={add}
          />
        ) : (
          <ul>
            {trips.map(({ tag, trip, net, money }) => (
              <li key={tag} className="border-t border-[var(--d-border)] first:border-t-0">
                <Link to={`/tags/${encodeURIComponent(tag)}`} className="block px-6 py-3.5 hover:bg-[var(--d-hover)]">
                  <span className="flex items-baseline justify-between gap-3">
                    <span className="min-w-0 truncate text-13 font-medium text-[var(--d-text)]">#{tag}</span>
                    <span className={`shrink-0 text-13 font-semibold d-num ${money?.over ? 'd-neg' : ''}`}>
                      {tagHeadline(net, money)}
                    </span>
                  </span>
                  <span className="block mt-0.5 text-12 d-cell-faint d-num truncate">
                    {tagSubline(net, money, trip, today) || 'No dates'}
                  </span>
                  {money && (
                    <Progress
                      className="mt-2.5"
                      value={money.pct}
                      color={money.over ? 'var(--d-neg)' : money.pct >= 80 ? 'var(--d-warn)' : undefined}
                    />
                  )}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Panel>
      <TripSheet
        open={making}
        onClose={() => setMaking(false)}
        tag={null}
        onSaved={tag => leaveThen(() => navigate(`/tags/${encodeURIComponent(tag)}`))}
      />
    </>
  )
}
