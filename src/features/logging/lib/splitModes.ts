/**
 * The five ways a bill gets divided between people.
 *
 * ── Why five ──
 *
 * They are not variations on one idea, they are five different things people
 * already say out loud at a table:
 *
 *   equal    "split it"
 *   exact    "mine was 340"
 *   percent  "you cover 70"
 *   shares   "two of us ate, you had one" - proportional without doing sums
 *   adjust   "same each, except I had the dessert"
 *
 * `adjust` is the one that looks redundant and is not. Everyone splitting
 * evenly EXCEPT for named extras is the commonest real bill there is, and
 * expressing it in exact amounts means recomputing every share by hand the
 * moment one number changes.
 *
 * ── Rounding is the whole difficulty ──
 *
 * 100 pesos between three people is 33.333 each, and three times 33.33 is
 * 99.99. A cent has to go somewhere, and if it goes nowhere the shares do not
 * add up to the money that actually left the account - which is the same
 * failure the category split exists to avoid, one decimal place down.
 *
 * So every mode routes through `distribute`, which floors each share and
 * hands the leftover cents out one at a time from the top. The result always
 * sums to the total, exactly, in every mode.
 */

import { baseSymbol } from '@/shared/lib/money/money'

import type { Recurring } from '@/types'

/** One person sharing, as resolveSplit takes them. */
export interface SplitParticipant {
  id: string
  included?: boolean
  value?: number
}

/** What a division comes to. */
export interface SplitResult {
  shares: Record<string, number>
  valid: boolean
  message: string | null
  allocated: number
  remaining: number
}

const round2 = (n: number) => Math.round(n * 100) / 100
const cents = (n: number) => Math.round(n * 100)

/** The modes, in the order they are offered. */
export const SPLIT_MODES = [
  { value: 'equal', label: 'Evenly', hint: 'Same share each' },
  { value: 'exact', label: 'Exact', hint: 'Type each amount' },
  { value: 'percent', label: '%', hint: 'Percent each' },
  { value: 'shares', label: 'Shares', hint: 'Proportional, by portions' },
  { value: 'adjust', label: '+/−', hint: 'Even, plus extras' },
]

/**
 * Split `totalCents` across `weights`, losing nothing.
 *
 * Floors every share, then gives the remaining cents out one each from the
 * start. That bias is deliberate and documented rather than random: a
 * predictable extra centavo on the first row is auditable, where scattering
 * them makes the same bill produce different numbers on different days.
 *
 * @param weights  any non-negative scale; only ratios matter
 * @returns cents, summing exactly to totalCents
 */
export function distribute(totalCents: number, weights: number[]): number[] {
  const sum = weights.reduce((s, w) => s + w, 0)
  if (!(sum > 0)) return weights.map(() => 0)
  const raw = weights.map(w => (totalCents * w) / sum)
  const out = raw.map(Math.floor)
  let left = totalCents - out.reduce((s, n) => s + n, 0)
  for (let i = 0; left > 0 && i < out.length; i++, left--) out[i] += 1
  return out
}

/**
 * Resolve one division into exact pesos per participant.
 *
 * `participants` are everyone sharing the bill INCLUDING you, because every
 * mode needs to know how many heads there are. You are `{ id: 'you' }`, and
 * your share is simply your row - it is not the remainder any more, because
 * in exact and percent mode you are one of the figures being typed.
 *
 * `value` means whatever the mode says it means: pesos, a percent, a count of
 * shares, or a plus-or-minus adjustment.
 */
export function resolveSplit({
  mode,
  total,
  participants,
}: {
  mode: string
  total: number
  participants: SplitParticipant[]
}): SplitResult {
  const live = participants.filter(p => p.included !== false)
  const T = cents(total)

  const byWeight = (weights: number[]) => {
    const got = distribute(T, weights)
    const shares: Record<string, number> = {}
    live.forEach((p, i) => {
      shares[p.id] = got[i] / 100
    })
    return shares
  }

  const nobody = { shares: {}, valid: false, allocated: 0, remaining: total }

  if (!(total > 0)) return { ...nobody, message: 'Add an amount first' }
  if (live.length === 0) return { ...nobody, message: 'Nobody is sharing this' }

  if (mode === 'equal') {
    return {
      shares: byWeight(live.map(() => 1)),
      valid: true,
      message: null,
      allocated: total,
      remaining: 0,
    }
  }

  if (mode === 'shares') {
    const w = live.map(p => Math.max(0, p.value ?? 0))
    if (w.reduce((s, n) => s + n, 0) <= 0) {
      return { ...nobody, message: 'Give at least one person a share' }
    }
    return { shares: byWeight(w), valid: true, message: null, allocated: total, remaining: 0 }
  }

  if (mode === 'exact') {
    const shares: Record<string, number> = {}
    let sum = 0
    for (const p of live) {
      const v = round2(p.value ?? 0)
      shares[p.id] = v
      sum = round2(sum + v)
    }
    const remaining = round2(total - sum)
    return {
      shares,
      valid: Math.abs(remaining) < 0.005,
      /* With the mark. Every other figure in the app carries one, and a
         bare "150.00 left to assign" beside a column of marked amounts reads as a
         different kind of number. */
      message:
        remaining > 0
          ? `${baseSymbol()}${remaining.toFixed(2)} left to assign`
          : remaining < 0
            ? `${baseSymbol()}${Math.abs(remaining).toFixed(2)} over`
            : null,
      allocated: sum,
      remaining,
    }
  }

  if (mode === 'percent') {
    const pct = live.map(p => Math.max(0, p.value ?? 0))
    const sum = round2(pct.reduce((s, n) => s + n, 0))
    if (Math.abs(sum - 100) >= 0.005) {
      return {
        shares: {},
        valid: false,
        message: sum < 100 ? `${round2(100 - sum)}% left` : `${round2(sum - 100)}% over`,
        allocated: round2((total * sum) / 100),
        remaining: round2(total - (total * sum) / 100),
      }
    }
    /* Weighted rather than multiplied out: 33.33% of 100 three times is
       99.99, and distribute is what makes the cents land. */
    return { shares: byWeight(pct), valid: true, message: null, allocated: total, remaining: 0 }
  }

  if (mode === 'adjust') {
    /* Extras come off the top, the rest is split evenly, then the extras go
       back on. That is what "same each, except I had the dessert" means. */
    const extra = live.map(p => round2(p.value ?? 0))
    const extraTotal = round2(extra.reduce((s, n) => s + n, 0))
    const base = round2(total - extraTotal)
    if (base < -0.005) {
      return {
        shares: {},
        valid: false,
        message: `Extras come to more than ${baseSymbol()}${total.toFixed(2)}`,
        allocated: extraTotal,
        remaining: base,
      }
    }
    const baseCents = distribute(
      cents(base),
      live.map(() => 1),
    )
    const shares: Record<string, number> = {}
    live.forEach((p, i) => {
      shares[p.id] = round2(baseCents[i] / 100 + extra[i])
    })
    return { shares, valid: true, message: null, allocated: total, remaining: 0 }
  }

  return { ...nobody, message: 'Unknown split' }
}

/**
 * What each mode's per-row input is called and shaped like.
 *
 * Here rather than in the component so the labels and the arithmetic cannot
 * drift apart - a field labelled "%" that feeds the shares branch is the kind
 * of bug nobody spots by reading either file on its own.
 */
export const MODE_FIELD = {
  equal: { kind: 'none' },
  /* A getter, not a string. The mark depends on the ledger's currency, and
     this table is a module constant that would otherwise be built once, in
     pesos, before anybody had read the preference. */
  exact: {
    kind: 'money',
    get prefix() {
      return baseSymbol()
    },
    placeholder: '0.00',
  },
  percent: { kind: 'number', suffix: '%', placeholder: '0' },
  shares: { kind: 'integer', suffix: '×', placeholder: '1' },
  adjust: {
    kind: 'money',
    get prefix() {
      return '+' + baseSymbol()
    },
    placeholder: '0.00',
  },
}

/**
 * Who owes what on a shared bill, this month.
 *
 * Lives here rather than in the component so the write path does not have to
 * import a React file. Takes the stored split - a mode and some typed values -
 * and resolves it against the amount the bill is charging NOW, which is the
 * whole reason the split is stored that way: a subscription whose price goes
 * up must not keep dividing last year's figure.
 *
 * Returns [] for a bill that is not shared, so the caller needs no branch.
 */
export function resolveBillShares(
  rec: Partial<Recurring> | null | undefined,
  total: number,
): Array<{ name: string; amount: number }> {
  const split = rec?.split
  const people = split?.people ?? []
  if (!people.length || !(total > 0)) return []
  // People to share with means there is a split.
  const stored = split!

  const num = (v: unknown) => {
    const n = parseFloat(String(v ?? '').replace(/[^0-9.-]/g, ''))
    return Number.isFinite(n) ? n : 0
  }

  const { shares } = resolveSplit({
    mode: stored.mode ?? 'equal',
    total,
    participants: [
      { id: 'you', included: stored.you?.included !== false, value: num(stored.you?.value) },
      ...people.map((p, i) => ({
        id: `p${i}`,
        included: p.included !== false,
        value: num(p.value),
      })),
    ],
  })

  return people
    .map((p, i) => ({ name: String(p.name ?? '').trim(), amount: shares[`p${i}`] ?? 0 }))
    .filter(p => p.name && p.amount > 0)
}
