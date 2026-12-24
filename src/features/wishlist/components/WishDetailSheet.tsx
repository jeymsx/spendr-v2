import { isReady, cleanLink } from '@/features/wishlist/lib/wishes'
import { fmt } from '@/shared/lib/money/money'
import { ACCENT, CATEGORY_FALLBACK, MONEY_IN } from '@/shared/lib/tones'
import AmountHero from '@/shared/ui/AmountHero'
import Button from '@/shared/ui/Button'
import DetailRow from '@/shared/ui/DetailRow'
import Sheet from '@/shared/ui/Sheet'
import Tag from '@/shared/ui/Tag'

import { fmtDay } from './Shared'

import type { WishRow } from '@/types'

/**
 * A wish, as the transaction sheet shows a transaction: what it is in a pill,
 * its price over the rule, its facts in a list, and what you can do with it -
 * Edit, and Buy - at the foot.
 *
 * Tapping a wish opens this rather than the form, because most of the time
 * you want to look at it (when does it ask? where was it sold?) or buy it,
 * and only sometimes change it.
 */
export interface WishDetailSheetProps {
  wish: WishRow | null
  open: boolean
  onClose: () => void
  onEdit: (w: WishRow) => void
  onBuy: (w: WishRow) => void
}

export default function WishDetailSheet({ wish, open, onClose, onEdit, onBuy }: WishDetailSheetProps) {
  if (!wish) return null
  const now = new Date()
  const status = wish.status ?? 'waiting'
  const ready = isReady(wish, now)
  const look =
    status === 'bought' ? LOOK.bought : status === 'skipped' ? LOOK.skipped : ready ? LOOK.ready : LOOK.waiting
  const link = cleanLink(wish.link)
  const decidedOn = wish.decidedAt ? fmtDay(wish.decidedAt.slice(0, 10)) : null

  const footer = (
    <div className="flex gap-3 sheet-foot-fill">
      <Button variant="secondary" className="flex-1" onClick={() => onEdit(wish)}>
        Edit
      </Button>
      {status !== 'bought' && (
        <Button className="flex-[2]" onClick={() => onBuy(wish)}>
          Buy
        </Button>
      )}
    </div>
  )

  return (
    <Sheet open={open} onClose={onClose} ariaLabel={`${wish.name}, on your wishlist`} footer={footer}>
      <div>
        <div className="flex justify-center">
          <Tag tone={look.tag} size="lg">
            {look.label}
          </Tag>
        </div>

        <AmountHero color={look.color} className="mt-5 mb-6">
          {fmt(wish.price, wish.currency || undefined)}
        </AmountHero>

        <div className="flex flex-col">
          <DetailRow label="Wish" value={wish.name} padded={false} isLast />
          {status === 'waiting' && (
            <DetailRow label="Asks on" value={fmtDay(wish.coolUntil) ?? 'Not set'} padded={false} isLast />
          )}
          {(status === 'bought' || status === 'skipped') && decidedOn && (
            <DetailRow
              label={status === 'bought' ? 'Bought' : 'Skipped'}
              value={decidedOn}
              sub={status === 'skipped' ? `${fmt(wish.price, wish.currency || undefined)} kept` : null}
              tone={status === 'skipped' ? 'text-emerald-600 dark:text-emerald-400' : ''}
              padded={false}
              isLast
            />
          )}
          {wish.createdAt && (
            <DetailRow label="Added" value={fmtDay(wish.createdAt.slice(0, 10)) ?? ''} padded={false} isLast />
          )}
          {link && (
            <DetailRow
              label="Link"
              value={
                <a
                  href={link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="press press-fade accent-ink font-semibold active:opacity-60"
                >
                  {hostOf(link)}
                </a>
              }
              padded={false}
              isLast
            />
          )}
        </div>
      </div>
    </Sheet>
  )
}

/** The pill and the figure's colour, by where the wish is. */
const LOOK = {
  waiting: {
    label: 'Cooling off',
    color: CATEGORY_FALLBACK,
    tag: 'neutral' as const,
  },
  ready: {
    label: 'Ready to decide',
    color: ACCENT,
    tag: 'accent' as const,
  },
  skipped: {
    label: 'Skipped',
    color: MONEY_IN,
    tag: 'good' as const,
  },
  bought: {
    label: 'Bought',
    color: CATEGORY_FALLBACK,
    tag: 'neutral' as const,
  },
}

/** "shopee.ph", for a link's row. */
function hostOf(url: string) {
  try {
    return new URL(url).hostname.replace(/^www\./, '')
  } catch {
    return 'Open link'
  }
}
