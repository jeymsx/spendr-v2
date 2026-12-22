/**
 * When the theme and the accent were last chosen on this device.
 *
 * They live in localStorage, because the page needs them before the database
 * opens, so they had no time beside them - and the sync, which pulls before
 * it pushes, put the cloud's old colour back over one just chosen. Every
 * other setting is compared by time (sync/preferences.ts); these two are now.
 */
export type Look = 'theme' | 'accent'

const keyOf = (look: Look) => `spendr-${look}-at`

export function stampLook(look: Look) {
  try {
    localStorage.setItem(keyOf(look), new Date().toISOString())
  } catch {
    // storage unavailable
  }
}

/** In ms, and 0 when it was never chosen here, so the cloud's wins. */
export function lookChosenAt(look: Look): number {
  try {
    return new Date(localStorage.getItem(keyOf(look)) ?? 0).getTime() || 0
  } catch {
    return 0
  }
}
