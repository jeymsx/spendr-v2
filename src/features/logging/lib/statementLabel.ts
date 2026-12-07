/** "Aug 26 – Sep 25", as the card's own page names a statement. */
export function fmtStatement({ cycleStart, cycleEnd }: { cycleStart: Date; cycleEnd: Date }) {
  const day = (d: Date) => d.toLocaleDateString('en-PH', { month: 'short', day: 'numeric' })
  return `${day(cycleStart)} – ${day(cycleEnd)}`
}
