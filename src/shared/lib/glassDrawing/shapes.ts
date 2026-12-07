import { circ, f, rpoly } from './geometry'
import { X } from './layers'

// ── Shapes more than one picture draws, and the helpers that build them ─────

/** A sparkle's four curved points. */
export function sparkle(cx: number, cy: number, R: number) {
  const k = R * 0.18
  return (
    `M${f(cx)} ${f(cy - R)}C${f(cx + k)} ${f(cy - k)} ${f(cx + k)} ${f(cy - k)} ${f(cx + R)} ${f(cy)}` +
    `C${f(cx + k)} ${f(cy + k)} ${f(cx + k)} ${f(cy + k)} ${f(cx)} ${f(cy + R)}` +
    `C${f(cx - k)} ${f(cy + k)} ${f(cx - k)} ${f(cy + k)} ${f(cx - R)} ${f(cy)}` +
    `C${f(cx - k)} ${f(cy - k)} ${f(cx - k)} ${f(cy - k)} ${f(cx)} ${f(cy - R)}Z`
  )
}

/** Little confetti, in the picture's own tones: each bit is x, y, rotation. */
export function confetti(bits: Array<[number, number, number]>) {
  return X(
    bits
      .map(([x, y, r], i) => {
        const c = ['{mid}', '{deep}', '{light}'][i % 3]
        return i % 2
          ? `<circle cx="${x}" cy="${y}" r="2.6" fill="${c}"/>`
          : `<rect x="${x - 4}" y="${y - 1.6}" width="8" height="3.2" rx="1.6" fill="${c}" transform="rotate(${r} ${x} ${y})"/>`
      })
      .join(''),
  )
}

export const TEARDROP = 'M64 110C52 95 36 81 36 57A28 28 0 0 1 92 57C92 81 76 95 64 110Z'
export const FLAME = 'M64 18C79 36 95 51 95 76A31 31 0 0 1 33 76C33 62 41 51 50 42C52 53 58 60 65 62C60 47 58 33 64 18Z'
export const SHIELD = 'M64 18L100 30V58C100 85 84 101 64 110C44 101 28 85 28 58V30Z'
export const BAG_BODY = rpoly(
  [
    [34, 50],
    [94, 50],
    [100, 108],
    [28, 108],
  ],
  9,
)
export const MONEY_BAG = 'M50 42C38 52 25 66 25 85C25 103 42 111 64 111C86 111 103 103 103 85C103 66 90 52 78 42Z'
export const HEART = 'M64 104C44 90 24 74 24 52A20 20 0 0 1 64 42A20 20 0 0 1 104 52C104 74 84 90 64 104Z'
export const BELL =
  'M64 22C49 22 40 34 40 50V71L32 83C30.5 85.5 32 88 35 88H93C96 88 97.5 85.5 96 83L88 71V50C88 34 79 22 64 22Z'
export const BIN = rpoly(
  [
    [34, 46],
    [94, 46],
    [88, 110],
    [40, 110],
  ],
  9,
)
/* A cloud: three bumps - a small one at the left, the tall one in the
   middle, one between at the right - over a flat foot, as one outline so the
   pane draws one rim. The arcs meet where the circles cross. */
export const CLOUD = 'M42 92H86A18 18 0 1 0 85.23 56.02A24 24 0 0 0 38.04 60.5A16 16 0 0 0 42 92Z'

/**
 * A ring with a hole in it: the outer circle one way round and the inner the
 * other, so the default fill rule leaves the middle empty.
 */
export function annulus(cx: number, cy: number, R: number, r: number) {
  return (
    circ(cx, cy, R) + `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 1 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 1 ${f(-2 * r)} 0Z`
  )
}

/**
 * Head and shoulders: a disc over a dome that is flat at its foot. `top` is
 * the head's top and `w` the shoulders' width.
 */
export function person(cx: number, top: number, w: number) {
  const hr = w * 0.27
  const head = circ(cx, top + hr, hr)
  const y = top + hr * 2 + w * 0.08
  const R = w / 2,
    k = w * 0.12,
    foot = y + R + w * 0.16
  const body =
    `M${f(cx - R)} ${f(foot - k)}V${f(y + R)}A${f(R)} ${f(R)} 0 0 1 ${f(cx + R)} ${f(y + R)}` +
    `V${f(foot - k)}A${f(k)} ${f(k)} 0 0 1 ${f(cx + R - k)} ${f(foot)}H${f(cx - R + k)}A${f(k)} ${f(k)} 0 0 1 ${f(cx - R)} ${f(foot - k)}Z`
  return head + body
}
