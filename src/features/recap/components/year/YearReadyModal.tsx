import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { LOGO } from '@/features/recap/lib/assets'
import { primeYearMusic } from '@/features/recap/lib/year/yearMusic'
import { YEAR_GROUND, YEAR_GROUND_IMAGE } from '@/features/recap/lib/year/yearTheme'
import { markYearSeen } from '@/features/recap/lib/yearSeen'
import Sheet from '@/shared/ui/Sheet'

/** How long the picture is waited for before the pop-up opens without it. */
const PICTURE_MS = 3000

export interface YearReadyModalProps {
  year: number
  onClose: () => void
}

/**
 * "Your 2026 Wrapped is ready", once, the first time Home opens in January
 * (app/launchNews.ts).
 *
 * Laid out as the cards the story ends on (lib/year/yearPicture.ts), the
 * same in light and dark: their picture of Spendr's blue rings, whose year
 * it is under the ring, and every word white, kept to the left. It says the
 * story is there and shows nothing out of it: the figures are what the story
 * is for.
 *
 * Later is a real answer: the card stays on Home for two weeks, and the row
 * on Insights all year.
 */
export default function YearReadyModal({ year, onClose }: YearReadyModalProps) {
  const navigate = useNavigate()
  const [closing, setClosing] = useState(false)

  // It opens with its picture in place, not a dark card the rings pop into.
  // Offline before it was ever fetched, it opens on the ground's colour.
  const [ready, setReady] = useState(false)
  useEffect(() => {
    const show = () => setReady(true)
    const picture = new Image()
    picture.onload = show
    picture.onerror = show
    picture.src = YEAR_GROUND_IMAGE
    const late = setTimeout(show, PICTURE_MS)
    return () => clearTimeout(late)
  }, [])

  function close() {
    setClosing(true)
    // Once the sheet has played its way out: being seen is what takes it off the page.
    setTimeout(() => {
      onClose()
      markYearSeen(year)
    }, 260)
  }
  function watch() {
    // This tap is the one an iPhone lets start the music (yearMusic.ts).
    primeYearMusic()
    markYearSeen(year)
    onClose()
    navigate(`/wrapped/${year}`)
  }

  return (
    <Sheet
      open={ready && !closing}
      onClose={close}
      z={400}
      scrim={60}
      handle={false}
      ariaLabel={`Your ${year} Wrapped is ready`}
      surface="bg-[#1C1C1C]"
      className="overflow-hidden !border-0"
      bodyClassName="!p-0"
    >
      {/* The room above the words is a share of the width, as the ring in the picture is. */}
      <div
        className="relative isolate overflow-hidden px-6 pt-[47%] pb-[max(24px,env(safe-area-inset-bottom))] text-white"
        style={{ backgroundColor: YEAR_GROUND }}
      >
        <img
          src={YEAR_GROUND_IMAGE}
          alt=""
          className="absolute inset-0 -z-10 h-full w-full object-cover object-top"
          draggable={false}
        />
        <p className="flex items-center gap-2 text-14 font-semibold text-white/75">
          <img src={LOGO} alt="" width={24} height={24} draggable={false} />
          Spendr Wrapped
        </p>
        <p className="mt-3 -ml-1 text-88 font-semibold leading-none tracking-tighter">{year}</p>
        <h2 className="mt-3 text-20 font-semibold tracking-tight">Your year is ready</h2>
        <p className="mt-1 text-15 text-pretty text-white/75">Plus a plan for {year + 1}.</p>
        {/* Later on the left, where the picture stays dark. */}
        <div className="mt-7 flex gap-3">
          <button
            type="button"
            onClick={close}
            className="h-12 flex-1 rounded-full bg-black/35 hover:bg-black/45 text-16 font-semibold text-white press"
          >
            Later
          </button>
          <button
            type="button"
            onClick={watch}
            className="h-12 flex-[1.6] rounded-full bg-white hover:bg-white/90 text-16 font-semibold press"
            style={{ color: YEAR_GROUND }}
          >
            Watch it
          </button>
        </div>
      </div>
    </Sheet>
  )
}
