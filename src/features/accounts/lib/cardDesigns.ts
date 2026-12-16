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
 * What lives here is the list, its order, and the name shown under the
 * gallery. Only the name: the picture above it already shows what it is.
 *
 * `classic` is first and is the default: no pattern at all, which is what
 * every account created before this existed looks like. An account with no
 * `design` field renders as classic without needing a migration.
 */

/** One design in the gallery. */
export interface CardDesign {
  key: string
  name: string
}

export const CARD_DESIGNS: CardDesign[] = [
  {
    key: 'classic',
    name: 'Classic',
  },
  {
    key: 'orbit',
    name: 'Orbit',
  },
  {
    key: 'bloom',
    name: 'Bloom',
  },
  {
    key: 'sweep',
    name: 'Sweep',
  },
  {
    key: 'glitter',
    name: 'Glitter',
  },
  {
    key: 'mosaic',
    name: 'Mosaic',
  },
  {
    key: 'fluted',
    name: 'Fluted',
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
