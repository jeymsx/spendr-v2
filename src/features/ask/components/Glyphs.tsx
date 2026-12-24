import type { Glyph } from '@/features/ask/lib/answer'

const PATHS: Record<Glyph | 'check' | 'send' | 'mic' | 'again', string[]> = {
  gift: ['M4 11h16v9H4z', 'M3 7h18v4H3z', 'M12 7v13', 'M12 7S10.5 3 8 3.5 8 7 12 7Z', 'M12 7s1.5-4 4-3.500S16 7 12 7Z'],
  target: ['M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z', 'M12 16.500a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9Z'],
  receipt: ['M6 3h12v18l-3-2-3 2-3-2-3 2Z', 'M10 8h4', 'M10 12h4'],
  calendar: ['M4 6.500h16V20H4z', 'M4 10.500h16', 'M8.5 4v4', 'M15.5 4v4'],
  card: ['M3 6h18v12H3z', 'M3 10h18', 'M7 14.500h3'],
  bag: ['M5 8h14l-1 12H6Z', 'M9 10.500V7a3 3 0 0 1 6 0v3.5'],
  chart: ['M4 20h16', 'M7 16v-4', 'M12 16V6', 'M17 16V9'],
  broom: ['M14 4 10.5 12', 'M7 12h8l1.5 8h-11Z', 'M10 16v4', 'M13 16v4'],
  help: [
    'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18Z',
    'M9.7 9.500a2.4 2.4 0 1 1 3.3 2.300c-.7.3-1 .8-1 1.5',
    'M12 16.500v.01',
  ],
  check: ['m5 12.5 4.5 4.500L19 7.5'],
  send: ['M12 19V5', 'M5.5 11.5 12 5l6.5 6.5'],
  mic: ['M12 3a3 3 0 0 1 3 3v5a3 3 0 0 1-6 0V6a3 3 0 0 1 3-3Z', 'M5.5 11.500a6.5 6.5 0 0 0 13 0', 'M12 18v3'],
  again: ['M12 5v14', 'M5 12h14'],
}

/** Ask Spendr's own line glyphs, in one weight. */
export default function AskGlyph({ name, size = 20 }: { name: keyof typeof PATHS; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={name === 'send' ? 2.4 : 2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {PATHS[name].map(d => (
        <path key={d} d={d} />
      ))}
    </svg>
  )
}
