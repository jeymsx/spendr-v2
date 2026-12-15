import { AnimatePresence } from 'motion/react'

import { transferLine } from '@/features/recurring/lib/transfers'
import Button from '@/shared/ui/Button'
import Card from '@/shared/ui/Card'
import { PresenceItem, RowDivider } from '@/shared/ui/Presence'
import SectionLabel from '@/shared/ui/SectionLabel'

import BillMark from '../BillMark'

import type { Recurring } from '@/types'

interface ToMoveCardProps {
  /** Transfers due today or before, not yet moved or skipped. */
  due: Recurring[]
  onMove: () => void
}

/**
 * The transfers whose day has come, at the top of the Recurring page: the
 * in-app half of the reminder, for whoever opens the app before the
 * notification. Nothing at all when none are due.
 */
export default function ToMoveCard({ due, onMove }: ToMoveCardProps) {
  if (!due.length) return null
  return (
    <section className="pt-5" data-to-move>
      <SectionLabel inset="gutter" gap="tight">
        To move
      </SectionLabel>
      <div className="px-5">
        <Card clip>
          <AnimatePresence initial={false}>
            {due.map((r, i) => (
              <PresenceItem key={r.id}>
                <div className="flex items-center gap-3 px-4 py-3.5">
                  <BillMark transfer size={20} boxClass="w-10 h-10 rounded-2xl" />
                  <span className="flex-1 min-w-0">
                    <span className="block text-14 font-semibold text-slate-800 dark:text-white truncate">
                      {transferLine(r)}
                    </span>
                    <span className="block text-11 text-slate-500 dark:text-slate-400 truncate">from {r.account}</span>
                  </span>
                </div>
                <RowDivider hidden={i === due.length - 1} />
              </PresenceItem>
            ))}
          </AnimatePresence>
          <div className="px-4 pb-4 pt-1">
            <Button block onClick={onMove}>
              {due.length > 1 ? 'Review and move' : 'Review and move it'}
            </Button>
          </div>
        </Card>
      </div>
    </section>
  )
}
