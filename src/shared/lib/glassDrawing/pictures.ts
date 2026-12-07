import { circ, ell, ring, rpoly, rr } from './geometry'
import { G, S, X, Y, type Layer } from './layers'
import { BAG_BODY, confetti, FLAME, HEART, MONEY_BAG, SHIELD, sparkle, TEARDROP } from './shapes'

/**
 * Each picture: a function of nothing, returning its layers. Drawn in a 128
 * box with the subject in roughly 16-112, leaving room for the shadow.
 */
export const PICTURES: Record<string, () => Layer[]> = {
  gift: () => [
    S(ell(50, 37, 15, 9) + ell(78, 37, 15, 9), { t: 'rotate(-6 64 37)', tone: 'mid' }),
    G(rr(30, 60, 68, 48, 11)),
    G(rr(23, 45, 82, 21, 9)),
    S(rr(57, 45, 14, 63, 4), { depth: [1.6, 2.2] }),
    S(circ(64, 45, 7), { depth: [1, 1.4] }),
  ],
  sparkles: () => [
    S(sparkle(52, 72, 34)),
    G(sparkle(90, 40, 20)),
    S(sparkle(94, 96, 12), { tone: 'mid', depth: [1.4, 2] }),
  ],
  cash: () => [
    S(rr(16, 32, 78, 50, 9), { t: 'rotate(-14 55 57)' }),
    G(rr(28, 50, 84, 52, 10)),
    Y('pesoCoin', { x: 70, y: 76, s: 1.35, w: 2 }),
    S(circ(100, 100, 12), { tone: 'mid', depth: [1.6, 2.2] }),
    Y('peso', { x: 100, y: 100, s: 0.62, w: 2.6, ink: 'white' }),
  ],
  coin: () => [S(circ(56, 58, 33)), G(circ(72, 72, 33)), Y('peso', { x: 72, y: 72, s: 1.55, w: 2.2 })],
  coins: () => [
    S(ell(52, 92, 30, 11), { depth: [0, 8] }),
    S(ell(52, 76, 30, 11), { depth: [0, 8] }),
    G(circ(82, 58, 28)),
    Y('peso', { x: 82, y: 58, s: 1.3, w: 2.2 }),
  ],
  piggy: () => [
    S(rr(40, 88, 12, 20, 5) + rr(74, 88, 12, 20, 5), { depth: [1.6, 2] }),
    S(
      rpoly(
        [
          [40, 50],
          [46, 30],
          [58, 46],
        ],
        4,
      ),
      { tone: 'mid' },
    ),
    S(circ(62, 30, 12), { tone: 'mid', depth: [1.6, 2] }),
    Y('peso', { x: 62, y: 30, s: 0.6, w: 2.8, ink: 'white' }),
    G(ell(62, 72, 42, 31)),
    S(rr(96, 62, 16, 20, 7), { depth: [1.6, 2] }),
    X(
      '<circle cx="102" cy="72" r="1.6" fill="#fff"/><circle cx="107" cy="72" r="1.6" fill="#fff"/>' +
        '<circle cx="84" cy="62" r="3" fill="{deeper}"/>' +
        '<path d="M50 50h22" stroke="{deeper}" stroke-width="3.2" stroke-linecap="round"/>' +
        '<path d="M22 70c-8-2-8-10-2-10s4 8-4 8" fill="none" stroke="{deep}" stroke-width="3" stroke-linecap="round"/>',
    ),
  ],
  scale: () => [
    S(rr(40, 100, 48, 10, 5)),
    S(rr(60, 28, 8, 76, 4), { tone: 'mid' }),
    S(rr(20, 32, 88, 8, 4)),
    X(
      '<path d="M26 40 16 74M26 40l20 34M102 40 92 66M102 40l20 26" stroke="{deep}" stroke-width="1.6" fill="none" opacity=".6"/>',
    ),
    G('M10 74H52A21 12 0 0 1 10 74Z'),
    G('M86 66H128A21 12 0 0 1 86 66Z', { t: 'translate(-6 0)' }),
    S(circ(64, 28, 6), { tone: 'mid', depth: [1, 1.4] }),
  ],
  calendar: () => [
    S(rr(22, 32, 74, 72, 13), { t: 'rotate(-10 59 68)' }),
    G(rr(32, 40, 76, 72, 13)),
    S('M45 40H95A13 13 0 0 1 108 53V60H32V53A13 13 0 0 1 45 40Z', { depth: [0, 0] }),
    S(rr(50, 28, 7, 20, 3.5) + rr(83, 28, 7, 20, 3.5), { tone: 'mid', depth: [1.2, 1.6] }),
    X(
      '<g fill="{deep}" opacity=".55">' +
        [0, 1, 2, 3]
          .map(c =>
            [0, 1, 2]
              .map(r => (c === 2 && r === 1 ? '' : `<circle cx="${50 + c * 14}" cy="${74 + r * 12}" r="2.6"/>`))
              .join(''),
          )
          .join('') +
        '</g>',
    ),
    S(rr(72, 80, 16, 14, 4), { tone: 'mid', depth: [1, 1.4] }),
  ],
  bag: () => [
    S(BAG_BODY, { t: 'rotate(-12 64 80) translate(-10 -4)' }),
    G(BAG_BODY),
    X('<path d="M48 54V42a16 16 0 0 1 32 0v12" fill="none" stroke="{deep}" stroke-width="5" stroke-linecap="round"/>'),
    Y('peso', { x: 64, y: 82, s: 1.1, w: 2.4 }),
  ],
  pin: () => [
    S(ell(64, 106, 30, 8), { tone: 'light', depth: [0, 2] }),
    S(TEARDROP, { t: 'rotate(10 64 64) translate(10 -6)' }),
    G(TEARDROP),
    S(circ(64, 56, 11), { depth: [1.4, 1.8] }),
  ],
  target: () => [
    S(circ(56, 64, 38)),
    G(circ(66, 70, 38)),
    X(
      '<g fill="none" stroke="{deep}" stroke-width="3" opacity=".75"><circle cx="66" cy="70" r="26"/><circle cx="66" cy="70" r="14"/></g>',
    ),
    S(circ(66, 70, 6), { depth: [1, 1.4] }),
    X('<path d="M66 70 104 32" stroke="{deeper}" stroke-width="5" stroke-linecap="round"/>'),
    S(
      rpoly(
        [
          [98, 24],
          [112, 20],
          [108, 34],
          [100, 38],
          [94, 32],
        ],
        3,
      ),
      { tone: 'mid', depth: [1.2, 1.6] },
    ),
  ],
  chartUp: () => [
    S(rr(20, 30, 72, 72, 13), { t: 'rotate(-10 56 66)' }),
    G(rr(32, 38, 78, 74, 13)),
    S(rr(46, 84, 11, 16, 3), { tone: 'mid', depth: [1, 1.4] }),
    S(rr(64, 72, 11, 28, 3), { tone: 'mid', depth: [1, 1.4] }),
    S(rr(82, 58, 11, 42, 3), { depth: [1, 1.4] }),
    X(
      '<path d="M44 72 62 58l12 8 24-22" fill="none" stroke="{deeper}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M86 42h14v14" fill="none" stroke="{deeper}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>',
    ),
  ],
  chartDown: () => [
    S(rr(20, 30, 72, 72, 13), { t: 'rotate(-10 56 66)' }),
    G(rr(32, 38, 78, 74, 13)),
    S(rr(46, 60, 11, 40, 3), { depth: [1, 1.4] }),
    S(rr(64, 72, 11, 28, 3), { tone: 'mid', depth: [1, 1.4] }),
    S(rr(82, 84, 11, 16, 3), { tone: 'mid', depth: [1, 1.4] }),
    X(
      '<path d="M44 52 62 66l12-8 24 22" fill="none" stroke="{deeper}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>' +
        '<path d="M86 82h14V68" fill="none" stroke="{deeper}" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round"/>',
    ),
  ],
  star: () => [
    S(rpoly(ring(58, 62, 38, 5, 16), 5), { t: 'rotate(-14 58 62)' }),
    G(rpoly(ring(68, 70, 38, 5, 16), 5)),
    S(sparkle(104, 30, 9), { tone: 'mid', depth: [1, 1.4] }),
  ],
  flame: () => [
    S(FLAME, { t: 'rotate(-12 64 70) translate(-8 -4)' }),
    G(FLAME, { t: 'translate(4 2)' }),
    S('M64 60C72 70 80 76 80 88A16 16 0 0 1 48 88C48 80 53 74 57 70C58 76 61 79 64 80C62 72 61 66 64 60Z', {
      t: 'translate(4 2)',
      tone: 'mid',
      depth: [1.2, 1.6],
    }),
  ],
  party: () => [
    S(
      rpoly(
        [
          [26, 110],
          [48, 54],
          [84, 90],
        ],
        6,
      ),
    ),
    G(ell(66, 72, 25, 11), { t: 'rotate(45 66 72)' }),
    X(
      '<path d="M72 44c6-8 2-16 10-18M88 58c8-4 16 0 18-8M60 34c2-6-2-10 2-14" fill="none" stroke="{mid}" stroke-width="3.6" stroke-linecap="round"/>',
    ),
    confetti([
      [96, 30, 30],
      [106, 42, 0],
      [84, 22, -40],
      [110, 70, 20],
      [70, 16, 0],
      [100, 86, 60],
    ]),
  ],
  moneyBag: () => [
    S('M50 42L41 24C51 29 57 22 64 27C71 22 77 29 87 24L78 42Z', { tone: 'mid' }),
    G(MONEY_BAG),
    S(rr(46, 38, 36, 9, 4.5), { depth: [1.2, 1.6] }),
    Y('peso', { x: 64, y: 80, s: 1.5, w: 2.4 }),
    S(circ(100, 100, 12), { tone: 'mid', depth: [1.6, 2] }),
  ],
  leaf: () => [
    S('M60 104C38 94 22 68 30 32C56 40 70 70 60 104Z'),
    X('<path d="M62 116C62 106 63 100 64 94" fill="none" stroke="{deep}" stroke-width="4" stroke-linecap="round"/>'),
    G('M64 104C64 76 78 48 108 36C114 68 96 98 64 104Z'),
    X(
      '<path d="M69 98C76 80 88 62 102 48" fill="none" stroke="{deep}" stroke-width="3" stroke-linecap="round" opacity=".75"/>',
    ),
  ],
  food: () => [
    S('M24 72c6-6 10 4 16-2s10 4 16-2 10 4 16-2 10 4 16-2 10 4 16 2v8H24z', { tone: 'mid', depth: [0, 2] }),
    S(rr(24, 76, 80, 14, 7)),
    G('M26 70C26 46 43 32 64 32C85 32 102 46 102 70Z'),
    G(rr(28, 88, 72, 20, 10)),
    X(
      '<g fill="#fff" opacity=".85"><ellipse cx="50" cy="48" rx="3" ry="1.7" transform="rotate(-20 50 48)"/><ellipse cx="66" cy="42" rx="3" ry="1.7"/><ellipse cx="80" cy="50" rx="3" ry="1.7" transform="rotate(20 80 50)"/><ellipse cx="62" cy="56" rx="3" ry="1.7"/></g>',
    ),
  ],
  seedling: () => [
    S('M64 70C64 48 52 36 28 36C28 58 40 70 64 70Z', { tone: 'mid' }),
    S('M64 62C64 42 76 30 100 30C100 52 88 62 64 62Z'),
    X('<path d="M64 76V56" stroke="{deep}" stroke-width="4" stroke-linecap="round"/>'),
    G(
      rpoly(
        [
          [36, 76],
          [92, 76],
          [84, 112],
          [44, 112],
        ],
        7,
      ),
    ),
    G(rr(32, 70, 64, 12, 6), { frost: 1.2 }),
  ],
  coffee: () => [
    S(ell(60, 110, 40, 8), { tone: 'light', depth: [0, 2] }),
    S('M92 60a14 14 0 0 1 0 28h-4v-8h4a6 6 0 0 0 0-12h-4v-8z', { tone: 'mid', depth: [1.4, 1.8] }),
    G('M30 50H90V82A28 28 0 0 1 62 110H58A28 28 0 0 1 30 82Z'),
    S(ell(60, 51, 29, 7), { depth: [0, 0] }),
    X(
      '<path d="M48 34c-4-5 4-8 0-13M62 34c-4-5 4-8 0-13M76 34c-4-5 4-8 0-13" fill="none" stroke="{light}" stroke-width="3.4" stroke-linecap="round"/>',
    ),
  ],
  trophy: () => [
    S(rr(40, 98, 48, 12, 6)),
    S(rr(58, 78, 12, 24, 3), { tone: 'mid' }),
    X(
      '<path d="M38 36H24v6a16 16 0 0 0 16 16M90 36h14v6a16 16 0 0 1-16 16" fill="none" stroke="{deep}" stroke-width="5" stroke-linecap="round"/>',
    ),
    G('M36 26H92V54A28 28 0 0 1 36 54Z'),
    Y('star', { x: 64, y: 50, s: 1.2, w: 2.2 }),
  ],
  medal: () => [
    S(
      rpoly(
        [
          [42, 14],
          [58, 14],
          [70, 52],
          [54, 52],
        ],
        3,
      ),
      { tone: 'mid' },
    ),
    S(
      rpoly(
        [
          [86, 14],
          [70, 14],
          [58, 52],
          [74, 52],
        ],
        3,
      ),
    ),
    G(circ(64, 80, 30)),
    Y('star', { x: 64, y: 80, s: 1.35, w: 2.2 }),
  ],
  wallet: () => [
    S(rr(32, 24, 62, 40, 8), { t: 'rotate(-10 63 44)' }),
    G(rr(22, 44, 86, 64, 13)),
    S(rr(80, 64, 32, 24, 9), { tone: 'mid', depth: [1.4, 1.8] }),
    X('<circle cx="92" cy="76" r="3.4" fill="#fff"/>'),
  ],
  card: () => [
    S(rr(18, 28, 82, 54, 10), { t: 'rotate(-12 59 55)' }),
    G(rr(30, 46, 84, 56, 11)),
    S(rr(44, 62, 17, 13, 3), { tone: 'light', depth: [0.8, 1] }),
    X('<path d="M44 88h26M78 88h12" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" opacity=".6"/>'),
  ],
  receipt: () => [
    S(rr(26, 24, 64, 84, 8), { t: 'rotate(-8 58 66)' }),
    G('M38 30H98V108L91 103 84 108 77 103 70 108 63 103 56 108 49 103 42 108 38 105Z'),
    X('<path d="M50 50h36M50 62h36M50 74h22" stroke="{deep}" stroke-width="3.6" stroke-linecap="round" opacity=".7"/>'),
    S(circ(84, 88, 9), { tone: 'mid', depth: [1, 1.4] }),
  ],
  shield: () => [
    S(SHIELD, { t: 'rotate(-10 64 64) translate(-8 -2)' }),
    G(SHIELD, { t: 'translate(4 2)' }),
    Y('check', { x: 68, y: 64, s: 1.6, w: 2.4 }),
  ],
  gauge: () => [
    S(circ(56, 62, 38)),
    G(circ(66, 70, 38)),
    X(
      '<path d="M40 82a28 28 0 1 1 52 0" fill="none" stroke="{deep}" stroke-width="4" stroke-linecap="round" stroke-dasharray="1 9" opacity=".7"/>',
    ),
    X('<path d="M66 76 84 54" stroke="{deeper}" stroke-width="5" stroke-linecap="round"/>'),
    S(circ(66, 76, 7), { depth: [1, 1.4] }),
  ],
  heart: () => [S(HEART, { t: 'rotate(-12 64 70) translate(-8 -4)' }), G(HEART, { t: 'translate(4 2)' })],
  rocket: () => [
    S('M54 88 40 104l4-22z M74 88l14 16-4-22z', { tone: 'mid' }),
    G('M64 16C80 30 88 50 86 74L74 90H54L42 74C40 50 48 30 64 16Z'),
    S(circ(64, 52, 9), { depth: [1.2, 1.6] }),
    X(
      '<path d="M58 96c2 8 6 12 6 18M70 96c-2 8-6 12-6 18" stroke="{mid}" stroke-width="4" stroke-linecap="round" fill="none" opacity=".8"/>',
    ),
  ],
  bank: () => [
    S(
      rpoly(
        [
          [18, 50],
          [64, 20],
          [110, 50],
        ],
        5,
      ),
    ),
    G(rr(26, 50, 76, 50, 6)),
    S(rr(34, 58, 9, 36, 3) + rr(52, 58, 9, 36, 3) + rr(67, 58, 9, 36, 3) + rr(85, 58, 9, 36, 3), {
      tone: 'mid',
      depth: [1, 1.4],
    }),
    S(rr(18, 100, 92, 10, 5)),
  ],
}
