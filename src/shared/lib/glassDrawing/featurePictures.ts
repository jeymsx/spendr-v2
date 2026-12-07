import { circ, rpoly, rr } from './geometry'
import { G, S, X, Y, type Layer } from './layers'
import { annulus, BELL, BIN, CLOUD, person } from './shapes'

/**
 * The pictures that stand for a feature or an empty page, each with a note
 * of what it is for. Drawn the same way as PICTURES in pictures.ts.
 */
export const FEATURE_PICTURES: Record<string, () => Layer[]> = {
  /* A Home Screen: the phone's pane over a second phone set back, its apps
     in a grid, and one new app arriving at the foot of it. For installing. */
  phone: () => [
    S(rr(34, 20, 50, 92, 13), { t: 'rotate(-11 59 66)' }),
    G(rr(42, 14, 52, 100, 13)),
    X(
      '<g fill="{deep}" opacity=".32">' +
        [0, 1, 2]
          .map(c =>
            [0, 1, 2].map(r => `<rect x="${50 + c * 13}" y="${28 + r * 13}" width="9" height="9" rx="2.8"/>`).join(''),
          )
          .join('') +
        '</g>',
    ),
    S(rr(56, 72, 24, 24, 7), { tone: 'mid', depth: [1.2, 1.6] }),
    Y('down', { x: 68, y: 84, s: 0.68, w: 2.6, ink: 'white' }),
    X('<rect x="60" y="104" width="16" height="3" rx="1.5" fill="{deep}" opacity=".35"/>'),
  ],
  /* A bell, a pane over a solid one tipped back, with its clapper under the
     rim and a dot for the notice it brings. For the daily reminder. */
  bell: () => [
    S(BELL, { t: 'rotate(-14 64 60) translate(-7 2)' }),
    G(BELL, { t: 'translate(3 0)' }),
    S(rr(61, 13, 12, 12, 6), { tone: 'mid', depth: [1, 1.2] }),
    S(circ(67, 99, 8.5), { tone: 'mid', depth: [1, 1.4] }),
    S(circ(94, 32, 10), { depth: [1.2, 1.6] }),
  ],
  /* A tick on a glass disc over a solid one, for good news that is an
     absence: nothing due, nothing owed, nothing stored twice. */
  allClear: () => [S(circ(56, 58, 36)), G(circ(68, 68, 36)), Y('check', { x: 68, y: 69, s: 2, w: 2.2 })],
  /* A lens over a card whose middle is a dashed outline: looked, and what
     should be here is not. For a link to something deleted, and a search
     that matched nothing. Nothing in the lens - a rule there reads as zoom. */
  notFound: () => [
    S(rr(14, 24, 72, 54, 11), { t: 'rotate(-10 50 51)' }),
    G(rr(24, 36, 78, 58, 12)),
    X(
      `<path d="${rr(36, 48, 50, 34, 7)}" fill="none" stroke="{deep}" stroke-width="3" stroke-dasharray="5 6" stroke-linecap="round" opacity=".5"/>`,
    ),
    G(circ(82, 78, 15)),
    S(
      annulus(82, 78, 20, 14) +
        rpoly(
          [
            [91.1, 94.9],
            [101.1, 104.9],
            [108.9, 97.1],
            [98.9, 87.1],
          ],
          5.5,
        ),
      { tone: 'mid', depth: [1.2, 1.6] },
    ),
  ],
  /* A page of rows, a tile and a line each, the last row only dashed: the
     entries that would be here. For no transactions. */
  ledger: () => [
    S(rr(24, 20, 62, 84, 10), { t: 'rotate(-9 55 62)' }),
    G(rr(36, 26, 66, 86, 12)),
    S(rr(46, 38, 14, 14, 4) + rr(46, 60, 14, 14, 4), { tone: 'mid', depth: [1, 1.4] }),
    X(
      '<path d="M68 45h24M68 67h16" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" opacity=".6"/>' +
        `<path d="${rr(46, 82, 14, 14, 4)}" fill="none" stroke="{deep}" stroke-width="2.4" stroke-dasharray="3 4" opacity=".5"/>` +
        '<path d="M68 89h20" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" stroke-dasharray="1 7" opacity=".5"/>',
    ),
  ],
  /* An empty bin with its lid on. For Recently deleted. */
  trash: () => [
    S(BIN, { t: 'rotate(-10 64 78) translate(-9 -2)' }),
    G(BIN),
    X('<path d="M54 62v34M64 62v34M74 62v34" stroke="{deep}" stroke-width="3.4" stroke-linecap="round" opacity=".5"/>'),
    S(rr(26, 32, 76, 11, 5.5), { tone: 'mid', depth: [1.2, 1.6] }),
    S(rr(53, 22, 22, 12, 5), { tone: 'mid', depth: [1, 1.2] }),
  ],
  /* A page of notes, a title line and three under it, with a pencil across
     its corner. For Notes. */
  note: () => [
    S(rr(22, 22, 64, 84, 10), { t: 'rotate(-8 54 64)' }),
    G(rr(34, 22, 66, 88, 12)),
    X(
      '<path d="M47 42h28" stroke="{deep}" stroke-width="5" stroke-linecap="round" opacity=".7"/>' +
        '<path d="M47 57h40M47 69h40M47 81h24" stroke="{deep}" stroke-width="3.4" stroke-linecap="round" opacity=".5"/>',
    ),
    S(
      rr(88, 60, 13, 46, 5) +
        rpoly(
          [
            [88.6, 104],
            [100.4, 104],
            [94.5, 115],
          ],
          2,
        ),
      { tone: 'mid', t: 'rotate(38 94.5 88)', depth: [1.2, 1.6] },
    ),
  ],
  /* A saved card with a bolt on it, the Templates button's own mark. */
  template: () => [
    S(rr(18, 26, 80, 54, 10), { t: 'rotate(-12 58 53)' }),
    G(rr(28, 44, 84, 56, 11)),
    X('<path d="M42 62h30M42 74h20" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" opacity=".6"/>'),
    S(circ(92, 90, 16), { depth: [1.4, 1.8] }),
    Y('bolt', { x: 92, y: 90, s: 0.95, w: 2.4, ink: 'white' }),
  ],
  /* Two people, one set back behind the other. For debts, which are kept
     by person. */
  people: () => [S(person(56, 14, 50), { t: 'rotate(-10 56 60)' }), G(person(74, 32, 56))],
  /* The calendar, with a loop where its days would be. For recurring. */
  repeat: () => [
    S(rr(22, 32, 74, 72, 13), { t: 'rotate(-10 59 68)' }),
    G(rr(32, 40, 76, 72, 13)),
    S('M45 40H95A13 13 0 0 1 108 53V60H32V53A13 13 0 0 1 45 40Z', { depth: [0, 0] }),
    S(rr(50, 28, 7, 20, 3.5) + rr(83, 28, 7, 20, 3.5), { tone: 'mid', depth: [1.2, 1.6] }),
    Y('repeat', { x: 70, y: 86, s: 1.45, w: 2.3 }),
  ],
  /* A chart with a dashed line level across it. For a period with nothing
     in it: a line going up or down would draw a trend there is not. */
  chartFlat: () => [
    S(rr(20, 30, 72, 72, 13), { t: 'rotate(-10 56 66)' }),
    G(rr(32, 38, 78, 74, 13)),
    X(
      '<path d="M46 52v42h50" fill="none" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" stroke-linejoin="round" opacity=".5"/>' +
        '<path d="M56 74h38" stroke="{deeper}" stroke-width="4.4" stroke-linecap="round" stroke-dasharray="6 7"/>',
    ),
  ],
  /* Category tiles in a grid, the last one glass. For no categories. */
  tiles: () => [
    S(rr(22, 22, 38, 38, 11)),
    S(rr(68, 22, 38, 38, 11), { tone: 'mid' }),
    S(rr(22, 68, 38, 38, 11), { tone: 'mid' }),
    G(rr(62, 62, 46, 46, 13)),
  ],
  /* A cloud with an arrow rising into it, over a solid one set back. For
     cloud sync, before it is on. */
  cloud: () => [
    S(CLOUD, { t: 'rotate(-8 64 66) translate(-10 -14)' }),
    G(CLOUD, { t: 'translate(4 10)' }),
    Y('up', { x: 68, y: 80, s: 1.2, w: 2.4 }),
  ],
  /* A globe on a glass disc, for money from elsewhere: exchange rates. */
  globe: () => [S(circ(56, 58, 36)), G(circ(68, 68, 36)), Y('globe', { x: 68, y: 68, s: 2.2, w: 1.7 })],
}
