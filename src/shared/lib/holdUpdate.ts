/**
 * What a new version waits for (app/appUpdate.ts): anything a reload would
 * lose that the page itself does not show. A pop-up, a form or a field being
 * typed in is seen without asking.
 *
 * On its own, so that a feature can say so without the entry file having to
 * load the feature.
 */
const holds = new Set<() => boolean>()

/** No new version while this says so. Gives back how to stop asking it. */
export function holdUpdateWhile(busy: () => boolean) {
  holds.add(busy)
  return () => {
    holds.delete(busy)
  }
}

export const updateHeld = () => [...holds].some(busy => busy())
