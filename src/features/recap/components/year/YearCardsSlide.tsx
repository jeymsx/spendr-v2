import { useRef } from 'react'

import { useSlide } from '@/features/recap/components/Parts'
import { useCardPictures } from '@/features/recap/hooks/useCardPictures'
import { useYearTone } from '@/features/recap/hooks/useYearTone'

import { Beat, Beats } from './slides/Beats'
import { Headline } from './slides/Words'

export interface YearCardsSlideProps {
  cards: Array<{ id: string; name: string; render: () => Promise<Blob> }>
  picked: number
  onPick: (i: number) => void
}

// ── The close ─────────────────────────────────────────────────────────────

/**
 * The last slide: the cards to share, side by side, the one in the middle
 * picked. Swipe between them, or tap one; Share sends the picked one.
 */
export function YearCardsSlide({ cards, picked, onPick }: YearCardsSlideProps) {
  const { ink } = useYearTone()
  const { share } = useSlide()
  const urls = useCardPictures(cards)
  const rail = useRef<HTMLDivElement>(null)

  const step = () => {
    const el = rail.current
    const first = (el?.firstElementChild ?? null) as HTMLElement | null
    return first ? first.offsetWidth + 16 : 1
  }
  const go = (i: number) => rail.current?.scrollTo({ left: i * step(), behavior: 'smooth' })

  return (
    <Beats className="justify-center gap-4">
      <Headline>Share your year</Headline>
      <Beat className="w-[calc(100%+3rem)] -mx-6">
        <div
          ref={rail}
          data-interactive
          className="flex gap-4 overflow-x-auto snap-x snap-mandatory py-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          style={{ touchAction: 'pan-x', paddingInline: 'calc(50% - min(25cqw, 15cqh))' }}
          onScroll={e => {
            const i = Math.round(e.currentTarget.scrollLeft / step())
            if (i !== picked && i >= 0 && i < cards.length) onPick(i)
          }}
        >
          {cards.map((c, i) => (
            <button
              key={c.id}
              type="button"
              onClick={() => go(i)}
              aria-label={c.name}
              aria-current={i === picked ? 'true' : undefined}
              className="press snap-center shrink-0 rounded-[12px] overflow-hidden bg-white/[0.06]"
              style={{
                width: 'min(50cqw, 30cqh)',
                aspectRatio: '9 / 16',
                opacity: i === picked ? 1 : 0.55,
                transform: `scale(${i === picked ? 1 : 0.94})`,
                /* The shared press, plus the picked card's own grow: .press
                   lists `scale`, not `transform`, so it is named here too.
                   Both are symmetric about the centre, so the snap point
                   stays put. */
                transitionProperty: 'scale, opacity, transform',
              }}
            >
              {urls[c.id] && <img src={urls[c.id]} alt="" className="w-full h-full object-cover" draggable={false} />}
            </button>
          ))}
        </div>
      </Beat>
      <Beat>
        <button
          type="button"
          data-interactive
          onClick={() => share?.()}
          className="h-12 px-7 rounded-full bg-white hover:bg-white/90 text-16 font-semibold press"
          style={{ color: ink }}
        >
          Share this card
        </button>
      </Beat>
      <span className="sr-only">{cards[picked]?.name}</span>
    </Beats>
  )
}
