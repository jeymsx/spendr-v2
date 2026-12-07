import { achievementArt } from '@/features/achievements/lib/achievements'
import { glassBadgeSvg } from '@/shared/lib/glass'
import { formatAmount, maskedAmount } from '@/shared/lib/money/currency'

import { EMOJI_GLASS, LOGO_LARGE, artSvg, seeded, seedOf } from './assets'
import { loadFonts, loadGlass, loadImage, makeCanvas, toPng } from './canvasKit'
import { MONTH_SLIDES } from './pictureSlides'
import { DETAIL_SLIDES } from './pictureSlidesMore'
import { SUMMARY_SLIDE } from './pictureSummary'
import { monthName, parseMonth } from './recap'
import { personalityOf } from './recapCopy'

import type { Picture } from './pictureFrame'
import type { Recap } from './recap'
import type { RecapPalette, CardTone } from './theme'

/**
 * Every slide of the story as a picture to post: the slide's own colours,
 * its words and its drawing, at 1080 x 1920 (canvasKit.ts has the frame and
 * why it is drawn by hand).
 *
 * ── With the amounts, or without ──
 *
 * `hideAmounts` is for posting somewhere public. No sum of money is drawn:
 * a headline that was an amount becomes a share or a count - "Kept 27%",
 * "63 purchases" - and every other amount on the picture is masked the way
 * the app masks a hidden balance. What was not money - a category, a day, a
 * place, a percentage - stays, because it is the story.
 */

/**
 * The summary, four ways, for the share sheet to slide between: the story's
 * own card, in colour, and three of the looks Spendr itself comes in - dark
 * and light, the accent's light behind the app's own cards, and Lights out,
 * true black and flat. The same words and figures in all four (appLook).
 */
export const SUMMARY_LOOKS = [
  { id: 'colour', name: 'Colour' },
  { id: 'dark', name: 'Dark' },
  { id: 'light', name: 'Light' },
  { id: 'lightsout', name: 'Lights out' },
]

/**
 * The file a slide's picture is saved as.
 *
 * @param month  "2026-08"
 */
export function pictureName(month: string, id = 'summary', look = 'colour') {
  if (id !== 'summary') return `spendr-wrapped-${month}-${id}.png`
  return look === 'colour' ? `spendr-wrapped-${month}.png` : `spendr-wrapped-${month}-${look}.png`
}

/** The illustrations each picture draws, loaded before it starts. */
const NEEDS: Record<string, string[]> = {
  intro: ['wrapped-gift', 'sparkles'],
  spent: ['money-with-wings', 'coin'],
  kept: ['pig-face', 'coin', 'face-exhaling'],
  categories: [],
  days: ['spiral-calendar'],
  biggest: ['shopping-bags'],
  goto: ['round-pushpin'],
  budgets: ['bullseye', 'face-exhaling'],
  networth: ['rocket', 'chart-decreasing'],
  badges: ['glowing-star', 'sparkles'],
  personality: [],
  summary: ['wrapped-gift', 'sparkles'],
}

/* The size glass is flattened at (see loadGlass): the illustrations and the
   badges are drawn at up to 520 and 380, the marks on chips and tiles at 92. */
const ART_PX = 640
const MARK_PX = 192

export interface PictureInput {
  /** the slide: 'spent', 'kept', ... or 'summary' */
  id: string
  recap: Recap
  currency: string
  pal: RecapPalette
  /** the slide's own card; the summary's is the first */
  tone?: CardTone
  name?: string
  hideAmounts?: boolean
  /** the summary's look (SUMMARY_LOOKS); the other slides have one */
  look?: string
}

export async function renderPicture({
  id,
  recap,
  currency,
  pal,
  tone,
  name,
  hideAmounts = false,
  look = 'colour',
}: PictureInput): Promise<Blob> {
  const kind = (id in DRAW ? id : 'summary') as keyof typeof DRAW
  const persona = kind === 'personality' ? personalityOf(recap) : null
  const artNames = persona ? [persona.art] : NEEDS[kind]
  const badgeSvgs =
    kind === 'badges'
      ? recap.badges.slice(0, 6).map((b, i) => {
          const art = achievementArt(b.key)
          return art ? glassBadgeSvg({ ...art, id: `pb${i}`, size: ART_PX }) : null
        })
      : []
  /* The glass marks on chips and tiles, all of them: a few small pictures,
     cached after the first, and simpler than working out which this slide's
     copy will ask for. */
  const markNames = [...new Set(Object.values(EMOJI_GLASS))]
  const [logo, arts, badges, marks] = await Promise.all([
    loadImage(LOGO_LARGE),
    Promise.all(artNames.map(n => loadGlass(artSvg(n, pal.accent, undefined, ART_PX), ART_PX))),
    Promise.all(badgeSvgs.map(svg => (svg ? loadGlass(svg, ART_PX) : null))),
    Promise.all(markNames.map(n => loadGlass(artSvg(n, pal.accent, 0, MARK_PX), MARK_PX))),
    loadFonts(sampleText(recap, name)),
  ])
  const { year } = parseMonth(recap.month)
  const c: Picture = {
    recap,
    currency,
    pal,
    name,
    tone: kind === 'summary' || !tone ? pal.tones[0] : tone,
    hide: hideAmounts,
    logo,
    art: Object.fromEntries(artNames.map((n, i) => [n, arts[i]])),
    badges,
    marks: Object.fromEntries(markNames.map((n, i) => [n, marks[i]])),
    rand: seeded(seedOf(`${recap.month}-${kind}`)),
    money: v => (hideAmounts ? maskedAmount(currency) : formatAmount(v, currency)),
    month: monthName(recap.month),
    year,
    look,
  }
  const { canvas, g } = makeCanvas()
  DRAW[kind](g, c)
  return toPng(canvas)
}

/**
 * Everything a picture might draw in words, so every font file it needs is
 * loaded first - an accented name, a peso sign, a category in another script.
 */
function sampleText(r: Recap, name?: string) {
  const p = personalityOf(r)
  return [
    name ?? '',
    monthName(r.month),
    'Spendr Wrapped Made with Loyalty card Thank you for tracking Total',
    '0123456789 ₱$€£¥•×↑↓≈–…%',
    ...r.categories.map(x => x.name),
    r.goTo?.label ?? '',
    r.biggest?.description ?? '',
    r.biggest?.category ?? '',
    ...r.badges.map(b => b.name),
    ...(r.budgets?.rows.map(x => x.name) ?? []),
    p.name,
    p.line,
    ...p.traits.map(t => t.text),
  ].join(' ')
}

/*
 * Every slide's drawing, by its id. Each draws on the frame and helpers in
 * pictureFrame.ts; the summary's other looks are in pictureSummary.ts.
 */
const DRAW = { ...MONTH_SLIDES, ...DETAIL_SLIDES, ...SUMMARY_SLIDE }
