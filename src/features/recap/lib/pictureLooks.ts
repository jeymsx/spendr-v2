import { rgba } from './canvasKit'

import type { RecapPalette } from './theme'

export interface Look {
  /** the screen behind everything */
  ground: string
  /** the accent's light on it: x, y and the two radii as shares of the
   *  picture, as CSS's radial-gradient(rx ry at x y) has them, and stops */
  glows: Array<[number, number, number, number, Array<[number, string]>]>
  ink: string
  muted: string
  /** a tile's small caps */
  label: string
  good: string
  soft: string
  /** a tile */
  card: { fill: string; stroke: string; shadow: string | null; rim: string | null }
  /** the hero on the wallet's leather, or on a plain panel */
  wallet: boolean
  /** the verdict under the hero's figure */
  pill: { fill: string; text: string }
  /** the pill beside the name */
  year: { fill: string; stroke: string; text: string }
  /** the "Wrapped" label */
  mark: { paper: string; ink: string }
  /** how strongly the accent glows behind the gift: 0, not at all */
  giftGlow: number
  /** the shadow under the logo and the wallet */
  lift: number
  /** a hairline around the logo's white tile, on a ground as pale as it */
  logoRim: string | null
}

/**
 * Spendr's looks, in the app's own values. Dark is the Wrapped story's own
 * screen - #0b0f14 under the accent's light, as the story draws it behind
 * its cards - with the tiles as the app's tinted cards. Light is the same
 * on #f8fafc, with white cards on a hairline. Lights out is the flat look
 * in the dark: true black, near-black cards, and no light anywhere.
 *
 * Dark and light carry the figure on Home's net-worth wallet, in the
 * summary card's own gradient: the one the colour look is drawn in, and
 * clamped so white reads on it in every accent (theme.ts).
 */
export function appLook(id: string, pal: RecapPalette): Look {
  const a = (alpha: number) => rgba(pal.accent, alpha)
  const onWallet = { fill: 'rgba(0, 0, 0, 0.2)', text: '#FFFFFF' }
  if (id === 'light') {
    return {
      ground: '#F8FAFC',
      glows: [
        [
          0.5,
          -0.12,
          1.3,
          0.85,
          [
            [0, a(0.24)],
            [0.42, a(0.08)],
            [0.74, a(0)],
          ],
        ],
        [
          0.85,
          1.12,
          1.1,
          0.8,
          [
            [0, a(0.16)],
            [0.7, a(0)],
          ],
        ],
      ],
      ink: '#0F172A',
      muted: '#475569',
      label: '#64748B',
      // Green-700 and orange-700, as the paper tiles have them.
      good: '#15803D',
      soft: '#C2410C',
      card: { fill: '#FFFFFF', stroke: 'rgba(15, 23, 42, 0.08)', shadow: 'rgba(15, 23, 42, 0.07)', rim: null },
      wallet: true,
      pill: onWallet,
      year: { fill: '#FFFFFF', stroke: 'rgba(15, 23, 42, 0.08)', text: '#334155' },
      mark: { paper: pal.deepInk, ink: '#FFFFFF' },
      giftGlow: 0.2,
      lift: 0.14,
      logoRim: 'rgba(15, 23, 42, 0.08)',
    }
  }
  if (id === 'lightsout') {
    return {
      ground: '#000000',
      glows: [],
      ink: '#FFFFFF',
      muted: 'rgba(255, 255, 255, 0.62)',
      label: 'rgba(255, 255, 255, 0.5)',
      good: '#34D399',
      soft: '#FB923C',
      card: { fill: '#111113', stroke: 'rgba(255, 255, 255, 0.08)', shadow: null, rim: null },
      wallet: false,
      // The one place the accent shows, besides the glass.
      pill: { fill: a(0.22), text: '#FFFFFF' },
      year: { fill: '#1C1C1F', stroke: 'rgba(255, 255, 255, 0.08)', text: '#FFFFFF' },
      mark: { paper: '#FFFFFF', ink: pal.deepInk },
      giftGlow: 0,
      lift: 0,
      logoRim: null,
    }
  }
  return {
    ground: '#0B0F14',
    glows: [
      [
        0.5,
        -0.12,
        1.3,
        0.85,
        [
          [0, a(0.3)],
          [0.42, a(0.1)],
          [0.74, a(0)],
        ],
      ],
      [
        0.85,
        1.12,
        1.1,
        0.8,
        [
          [0, a(0.2)],
          [0.7, a(0)],
        ],
      ],
    ],
    ink: '#FFFFFF',
    muted: 'rgba(255, 255, 255, 0.66)',
    label: 'rgba(255, 255, 255, 0.55)',
    good: '#34D399',
    soft: '#FB923C',
    /* The app's dark card: the accent at a low wash, a hairline of it, and a
       catch of light along the top edge. No shadow: under a card you can see
       through, a canvas shadow shows through the card and muddies it. */
    card: { fill: a(0.1), stroke: a(0.22), shadow: null, rim: 'rgba(255, 255, 255, 0.07)' },
    wallet: true,
    pill: onWallet,
    year: { fill: 'rgba(255, 255, 255, 0.08)', stroke: 'rgba(255, 255, 255, 0.12)', text: '#FFFFFF' },
    mark: { paper: '#FFFFFF', ink: pal.deepInk },
    giftGlow: 0.35,
    lift: 0.3,
    logoRim: null,
  }
}
