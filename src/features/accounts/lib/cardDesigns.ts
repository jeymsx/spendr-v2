/**
 * Card face designs.
 *
 * A design is a decorative layer over the brand gradient - never a
 * replacement for it. That is the whole constraint: GCash has to stay GCash
 * blue and BPI has to stay BPI red whichever design is on them, because the
 * card faces exist so an account is recognisable at a glance before you read
 * its name. So every pattern here is white at low alpha, which reads the same
 * way over a light e-wallet green as over a near-black credit card.
 *
 * The patterns themselves live in index.css, keyed off `data-design`, because
 * each needs its own background-size and position - `cover` for the ones that
 * are a single composed illustration, a tile size for the repeating ones.
 * What lives here is the list, its order, and the words shown under the
 * gallery.
 *
 * `classic` is first and is the default: no pattern at all, which is what
 * every account created before this existed looks like. An account with no
 * `design` field renders as classic without needing a migration.
 *
 * `hint` is one short line, six or seven words. It replaced a full sentence
 * per design, which was genuinely too much: two lines of prose beneath a
 * picture of the thing they described, changing on every swipe. A phrase
 * names the idea without competing with the card for attention, which is what
 * the reference does under its own gallery.
 */

/** One design in the gallery. */
export interface CardDesign {
  key: string
  name: string
  hint: string
}

export const CARD_DESIGNS: CardDesign[] = [
  {
    key: 'classic',
    name: 'Classic',
    hint: 'Bare gradient, with the grain and sheen',
  },
  {
    key: 'orbit',
    name: 'Orbit',
    hint: 'Concentric bands off the right edge',
  },
  {
    key: 'bloom',
    name: 'Bloom',
    hint: 'Soft orbs, lit from the right',
  },
  {
    key: 'sweep',
    name: 'Sweep',
    hint: 'Two broad diagonals across the middle',
  },
  {
    key: 'glitter',
    name: 'Glitter',
    hint: 'Fine metallic fleck, generated not downloaded',
  },
  {
    key: 'mosaic',
    name: 'Mosaic',
    hint: 'A grid of frosted panes, lit from the right',
  },
  {
    key: 'fluted',
    name: 'Fluted',
    hint: 'Light through ribbed glass, on the diagonal',
  },
]

/**
 * Earlier keys, kept working.
 *
 * The first pass at these was ripple, wave and weave - hairline strokes and a
 * fine diagonal weft, which read as artefacts rather than art. The concepts
 * that survived were rebuilt bolder under new names, so the old keys map onto
 * their nearest replacement instead of falling back to classic and silently
 * losing a choice someone had already made.
 *
 * `onyx` joined them when it was dropped for reading too much like bloom - the
 * same soft radial construction, only darker - so it maps onto the design it
 * was too close to. An account already wearing it keeps a pattern rather than
 * quietly reverting to a bare gradient, which is the whole point of this map:
 * removing a design from the gallery must not silently undo somebody's choice.
 */
const ALIASES: Partial<Record<string, string>> = {
  aurora: 'bloom',
  ripple: 'orbit',
  wave: 'sweep',
  onyx: 'bloom',
  weave: 'bloom',
}

export const DEFAULT_DESIGN = 'classic'

/* The lookup, typed for a key that may be missing: nothing is aliased to
   null or undefined, so those read as no alias, as they always did. */
function aliasOf(key: string | null | undefined): string | undefined {
  return key == null ? undefined : ALIASES[key]
}

function isKnownDesign(key: string | null | undefined): key is string {
  return CARD_DESIGNS.some(d => d.key === key)
}

/** A stored value that is no longer a known design must not render as blank. */
export function normalizeDesign(key?: string | null): string {
  const resolved = aliasOf(key) ?? key
  return isKnownDesign(resolved) ? resolved : DEFAULT_DESIGN
}

export function designMeta(key?: string | null): CardDesign {
  return CARD_DESIGNS.find(d => d.key === normalizeDesign(key)) ?? CARD_DESIGNS[0]
}
