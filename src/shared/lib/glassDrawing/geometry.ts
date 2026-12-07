// ── Geometry ────────────────────────────────────────────────────────────────

export const f = (n: number) => Math.round(n * 100) / 100

/** Rounded rectangle. */
export function rr(x: number, y: number, w: number, h: number, r: number) {
  const k = Math.min(r, w / 2, h / 2)
  return `M${f(x + k)} ${f(y)}H${f(x + w - k)}A${f(k)} ${f(k)} 0 0 1 ${f(x + w)} ${f(y + k)}V${f(y + h - k)}A${f(k)} ${f(k)} 0 0 1 ${f(x + w - k)} ${f(y + h)}H${f(x + k)}A${f(k)} ${f(k)} 0 0 1 ${f(x)} ${f(y + h - k)}V${f(y + k)}A${f(k)} ${f(k)} 0 0 1 ${f(x + k)} ${f(y)}Z`
}

export function circ(cx: number, cy: number, r: number) {
  return `M${f(cx - r)} ${f(cy)}a${f(r)} ${f(r)} 0 1 0 ${f(2 * r)} 0a${f(r)} ${f(r)} 0 1 0 ${f(-2 * r)} 0Z`
}

export function ell(cx: number, cy: number, rx: number, ry: number) {
  return `M${f(cx - rx)} ${f(cy)}a${f(rx)} ${f(ry)} 0 1 0 ${f(2 * rx)} 0a${f(rx)} ${f(ry)} 0 1 0 ${f(-2 * rx)} 0Z`
}

/**
 * A polygon with every corner rounded by `r` - a quadratic bend through the
 * vertex, cut short on edges too short for the full radius.
 */
export function rpoly(pts: Array<[number, number]>, r: number) {
  const n = pts.length
  let d = ''
  for (let i = 0; i < n; i++) {
    const [x0, y0] = pts[(i - 1 + n) % n],
      [x1, y1] = pts[i],
      [x2, y2] = pts[(i + 1) % n]
    const l1 = Math.hypot(x0 - x1, y0 - y1),
      l2 = Math.hypot(x2 - x1, y2 - y1)
    const k = Math.min(r, l1 / 2, l2 / 2)
    const ax = x1 + ((x0 - x1) / l1) * k,
      ay = y1 + ((y0 - y1) / l1) * k
    const bx = x1 + ((x2 - x1) / l2) * k,
      by = y1 + ((y2 - y1) / l2) * k
    d += `${i === 0 ? 'M' : 'L'}${f(ax)} ${f(ay)}Q${f(x1)} ${f(y1)} ${f(bx)} ${f(by)}`
  }
  return `${d}Z`
}

/**
 * Points of a regular polygon, or a star when `inner` is given.
 *
 * `n` is the corners (a star's points), `inner` a star's inner radius, and
 * `rot` is in degrees; -90 puts a point at the top.
 */
export function ring(cx: number, cy: number, R: number, n: number, inner?: number, rot = -90): Array<[number, number]> {
  const pts: Array<[number, number]> = []
  const steps = inner ? n * 2 : n
  for (let i = 0; i < steps; i++) {
    const a = ((rot + (360 / steps) * i) * Math.PI) / 180
    const rad = inner && i % 2 ? inner : R
    pts.push([cx + Math.cos(a) * rad, cy + Math.sin(a) * rad])
  }
  return pts
}
