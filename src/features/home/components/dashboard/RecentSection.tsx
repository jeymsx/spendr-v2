import { AnimatePresence } from 'motion/react'

import { TxRow } from '@/features/home/components/Tiles'
import { txGlyphCat } from '@/features/transactions/lib/txRow'
import Card from '@/shared/ui/Card'
import EmptyState from '@/shared/ui/EmptyState'
import { PresenceItem } from '@/shared/ui/Presence'
import SectionHeading from '@/shared/ui/SectionHeading'

import type useRecentTransactions from '@/features/home/hooks/useRecentTransactions'
import type { Category } from '@/types'

type Recent = ReturnType<typeof useRecentTransactions>

export interface RecentSectionProps {
  recentTx: Recent['recentTx']
  recentRows: Recent['recentRows']
  catMap: Record<string, Category>
  layout: 'phone' | 'desktop'
}

/** Home's last few transactions, in one card. */
export default function RecentSection({ recentTx, recentRows, catMap, layout }: RecentSectionProps) {
  return (
    <>
      {/* ── Recent Transactions ──────────────────────────────────────────────── */}
      <section className="px-5 mt-8 pb-page">
        <SectionHeading inset="none" gap="none" actionLabel="See all" actionTo="/transactions">
          Recent
        </SectionHeading>
        <Card radius="3xl" clip className="mt-3">
          {recentTx.length === 0 ? (
            <EmptyState
              size="sm"
              art="ledger"
              title="No transactions yet"
              body={
                layout === 'desktop' ? (
                  // No + to tap on the desktop: its add button, or a key.
                  <>
                    Use <span className="font-semibold">Add transaction</span>, or press E
                  </>
                ) : (
                  <>
                    Tap <span className="font-semibold">+</span> to add your first entry
                  </>
                )
              }
            />
          ) : (
            <AnimatePresence key={recentRows.epoch} initial={false}>
              {recentTx.map((tx, i) => (
                <PresenceItem key={tx.id} appear={recentRows.arrival(tx.id!)}>
                  <TxRow
                    tx={tx}
                    cat={catMap[tx.category as string]}
                    glyph={txGlyphCat(tx, catMap)}
                    isLast={i === recentTx.length - 1}
                  />
                </PresenceItem>
              ))}
            </AnimatePresence>
          )}
        </Card>
      </section>
    </>
  )
}
