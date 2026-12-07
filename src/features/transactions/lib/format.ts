/** How a transaction sheet writes a date and a time. Part of ../TxDetailSheet.tsx. */

export function fmtDisplayDate(isoStr: string | null | undefined) {
  if (!isoStr) return ''
  const d = new Date(isoStr)
  return d.toLocaleDateString('en-PH', { weekday: 'short', month: 'short', day: 'numeric', year: 'numeric' })
}

export function fmtTime(isoStr: string | null | undefined) {
  if (!isoStr) return ''
  return new Date(isoStr).toLocaleTimeString('en-PH', { hour: 'numeric', minute: '2-digit', hour12: true })
}
