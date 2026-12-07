/** Instalment terms, and how the expense form writes dates. Part of ../AddExpense.tsx. */

// ── Helpers ────────────────────────────────────────────────────────────────────

// Shortcuts only. Issuers vary and change their offers, so any term from
// MIN_TERM to MAX_TERM can be typed in rather than picked from this list.
export const INSTALLMENT_TERMS = [3, 6, 9, 12, 18, 24, 36]

export const MIN_TERM = 2

export const MAX_TERM = 60

/** "Oct 5", with the year only when it is not this one. */
export function fmtShortDate(d: Date) {
  return d.toLocaleDateString('en-PH', {
    month: 'short',
    day: 'numeric',
    year: d.getFullYear() !== new Date().getFullYear() ? 'numeric' : undefined,
  })
}

export function fmtDateLabel(dateStr: string) {
  const today = new Date()
  const yest = new Date(today)
  yest.setDate(today.getDate() - 1)
  const todayKey = localDateStr(today)
  const yesterKey = localDateStr(yest)
  if (dateStr === todayKey) return 'Today'
  if (dateStr === yesterKey) return 'Yesterday'
  return fmtShortDate(new Date(dateStr + 'T00:00:00'))
}

/** A date as YYYY-MM-DD in local time. */
export function localDateStr(d: Date) {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
