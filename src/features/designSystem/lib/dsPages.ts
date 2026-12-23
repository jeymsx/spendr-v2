/**
 * The design system's table of contents: every page, in order, by group.
 *
 * One list that both layouts read, so the phone's index and the computer's
 * sidebar can never disagree about what exists. Content lives in
 * DsContent.tsx, keyed by the same slugs; dsPages.test.ts fails if a slug
 * here has no page there.
 *
 * `desktopOnly` pages draw the computer's own primitives (src/web/ui), whose
 * styles load only with the desktop bundle, so the phone lists them as
 * "open on a computer" instead of drawing them unstyled.
 */

export interface DsPage {
  slug: string
  title: string
  blurb: string
  desktopOnly?: boolean
}
export interface DsGroup {
  label: string
  pages: DsPage[]
}

export const DS_GROUPS: DsGroup[] = [
  {
    label: 'Foundations',
    pages: [
      { slug: 'principles', title: 'Principles', blurb: 'What every screen is trying to be' },
      { slug: 'colour', title: 'Colour', blurb: 'Accent, surfaces, meaning' },
      { slug: 'type', title: 'Type', blurb: 'Inter and the named sizes' },
      { slug: 'shape', title: 'Shape and depth', blurb: 'Radii, hairlines, shadows' },
      { slug: 'motion', title: 'Motion', blurb: 'Curves, press, springs' },
      { slug: 'words', title: 'Words', blurb: 'Sentence case, short, plain' },
      { slug: 'to-settle', title: 'To settle', blurb: 'Where the code still disagrees' },
    ],
  },
  {
    label: 'What there is',
    pages: [
      { slug: 'screens', title: 'Screens', blurb: 'Every screen, in every look' },
      { slug: 'components', title: 'All components', blurb: 'By name, and what each is for' },
    ],
  },
  {
    label: 'Phone components',
    pages: [
      { slug: 'buttons', title: 'Buttons', blurb: 'Button and IconButton' },
      { slug: 'cards', title: 'Cards and lists', blurb: 'Card, rows, headings, the end of a page' },
      { slug: 'inputs', title: 'Inputs', blurb: 'Amounts, fields, choices, switches' },
      { slug: 'feedback', title: 'Status', blurb: 'Empty, progress, loading' },
      { slug: 'sheets', title: 'Sheets and menus', blurb: 'Asking, editing, a few actions' },
    ],
  },
  {
    label: 'Computer components',
    pages: [{ slug: 'desktop', title: 'Desktop kit', blurb: 'Panels, controls, menus', desktopOnly: true }],
  },
]

/** Every page, flat, in reading order. */
export const DS_PAGES = DS_GROUPS.flatMap(g => g.pages)

export function dsPage(slug: string | undefined) {
  return DS_PAGES.find(p => p.slug === slug) ?? null
}

/**
 * The named text sizes in tailwind.config.js, in px. Written out rather than
 * imported because the config pulls in Tailwind's plugin API, which has no
 * place in the app's bundle; dsPages.test.ts checks the two agree.
 */
export const TYPE_STEPS = [10, 11, 12, 13, 14, 15, 16, 17, 18, 20, 22, 28, 32, 34, 38, 44, 56, 64, 88, 112]

/** What each step is for, where it has one job. */
export const TYPE_USES: Record<number, string> = {
  11: 'Captions',
  12: 'Section labels',
  13: 'Row text, small buttons',
  14: 'Body, buttons',
  15: 'Form rows',
  16: 'Section headings',
  17: 'Sheet titles',
  20: 'List page titles',
  28: 'Onboarding headings',
  38: 'Hero figures',
  44: 'Wrapped figures',
  88: 'Year Wrapped numbers',
  112: 'Year Wrapped hero',
}
