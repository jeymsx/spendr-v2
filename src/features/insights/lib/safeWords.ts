import { dayName } from '@/shared/lib/dayWords'

/** The parts of the forecast Safe to spend is read from. */
interface SafeReading {
  safeToSpend: number
  safePerDay: number | null
  safeUntil: Date | null
}

/**
 * Safe to spend, as every screen says it: Home, Insights and the Forecast
 * page, on the phone and on a computer.
 *
 * A day's worth when there is a usual day to go by ("₱664.00 a day"), and the
 * whole amount for a ledger too new to have one.
 */
export function safeFigure(f: SafeReading): { value: number; unit: string } {
  return f.safePerDay == null ? { value: f.safeToSpend, unit: '' } : { value: f.safePerDay, unit: 'a day' }
}

/** How far it looks: "Until payday, Dec 29", or two weeks with no payday to look to. */
export function safeUntilWords(f: SafeReading): string {
  if (!f.safeUntil) return 'For the next 2 weeks'
  const day = dayName(f.safeUntil)
  return `Until payday, ${day === 'Tomorrow' || day === 'Today' ? day.toLowerCase() : day}`
}
