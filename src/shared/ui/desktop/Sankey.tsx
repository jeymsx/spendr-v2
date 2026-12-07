import { useLayoutEffect, useMemo, useRef, useState } from 'react'

import { fmt } from '@/shared/lib/money/money'

import { NODE, bandOf, flowLayout, labelOf, pctOf } from './sankeyLayout'

import type { FlowNode, PlacedNode } from './sankeyLayout'

/**
 * Where money came from and where it went, as a flow: the sources on the
 * left, one node in the middle for all of it, what it went on at the right,
 * each band as thick as its share (the numbers are sankeyLayout's).
 *
 * Drawn as plain SVG at the container's measured width, so its text never
 * stretches. Hovering a node or a band picks out its path and tells the
 * caller (`onHover`, for a readout); pressing one - or Enter on a focused
 * node - hands it to `onSelect` with the point it was pressed at, for a
 * popover to open from. `selected` keeps that one picked out while it is
 * open. The middle node is `id: 'mid'`.
 */
export type PickedNode =
  PlacedNode | { id: 'mid'; name: string; value: number; side: 'mid'; pct: number; color: string }

export interface SankeyProps {
  sources: FlowNode[]
  targets: FlowNode[]
  middle: string
  height?: number
  currency?: string
  selected?: string | null
  onHover?: (node: PickedNode | null) => void
  onSelect?: (node: PickedNode, at: { x: number; y: number }) => void
}

export default function Sankey({
  sources,
  targets,
  middle,
  height = 380,
  currency,
  selected = null,
  onHover,
  onSelect,
}: SankeyProps) {
  const box = useRef<HTMLDivElement | null>(null)
  const [width, setWidth] = useState(900)
  const [hover, setHover] = useState<string | null>(null)
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const measure = () => setWidth(Math.max(480, el.clientWidth))
    measure()
    if (typeof ResizeObserver === 'undefined') return
    const ro = new ResizeObserver(measure)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const layout = useMemo(() => flowLayout({ sources, targets, width, height }), [sources, targets, width, height])
  const { total, midX, midY, midH, tall, left, right } = layout

  const mid: PickedNode = { id: 'mid', name: middle, value: total, side: 'mid', pct: 100, color: 'var(--d-text-2)' }
  const lit = hover ?? selected
  const dim = (id: string) => (lit && lit !== id && !(lit === 'mid') ? 0.25 : 1)
  const enter = (n: PickedNode) => {
    setHover(n.id)
    onHover?.(n)
  }
  const leave = () => {
    setHover(null)
    onHover?.(null)
  }
  const press = (n: PickedNode, at: { x: number; y: number }) => onSelect?.(n, at)
  /** Enter or Space on a focused node opens it where the node is. */
  const key = (n: PickedNode) => (e: React.KeyboardEvent<SVGGElement>) => {
    if (e.key !== 'Enter' && e.key !== ' ') return
    e.preventDefault()
    const r = e.currentTarget.getBoundingClientRect()
    press(n, { x: r.left + r.width / 2, y: r.top + r.height / 2 })
  }
  const aria = (name: string, value: number, pct: number) =>
    `${name}: ${fmt(value, currency)}, ${pctOf(pct)}%. Press Enter to see what is in it.`

  return (
    <div ref={box} className="d-sankey w-full select-none" onMouseLeave={leave}>
      <svg width={width} height={tall} role="group" aria-label={`${middle}: ${fmt(total, currency)}`}>
        {[...left, ...right].map(n => (
          <path
            key={`b-${n.id}`}
            d={bandOf(layout, n)}
            fill={n.color}
            fillOpacity={0.3 * dim(n.id)}
            className="d-sankey-hit"
            style={{ transition: 'fill-opacity var(--dur-quick) var(--ease-out)' }}
            onMouseEnter={() => enter(n)}
            onClick={e => press(n, { x: e.clientX, y: e.clientY })}
          />
        ))}

        <g
          className="d-sankey-hit"
          role="button"
          tabIndex={0}
          aria-label={`${middle}: ${fmt(total, currency)}. Press Enter for the summary.`}
          onMouseEnter={() => enter(mid)}
          onClick={e => press(mid, { x: e.clientX, y: e.clientY })}
          onKeyDown={key(mid)}
          onFocus={() => enter(mid)}
          onBlur={leave}
        >
          {/* A wider target than the 8px bar. */}
          <rect x={midX - 6} y={midY} width={NODE + 12} height={midH} fill="transparent" />
          <rect className="d-sankey-bar" x={midX} y={midY} width={NODE} height={midH} rx={3} fill="var(--d-text-2)" />
          <text
            x={midX + NODE / 2}
            y={midY - 10}
            textAnchor="middle"
            fontSize="13"
            fontWeight="600"
            fill="var(--d-text)"
          >
            {middle} · <tspan className="d-num">{fmt(total, currency)}</tspan>
          </text>
        </g>

        {[...left, ...right].map(n => (
          <g
            key={`n-${n.id}`}
            className="d-sankey-hit"
            role="button"
            tabIndex={0}
            aria-label={aria(n.name, n.value, n.pct)}
            opacity={dim(n.id)}
            style={{ transition: 'opacity var(--dur-quick) var(--ease-out)' }}
            onMouseEnter={() => enter(n)}
            onClick={e => press(n, { x: e.clientX, y: e.clientY })}
            onKeyDown={key(n)}
            onFocus={() => enter(n)}
            onBlur={leave}
          >
            <rect className="d-sankey-bar" x={n.x} y={n.y} width={NODE} height={n.h} rx={3} fill={n.color} />
            <text
              x={n.side === 'left' ? n.x - 10 : n.x + NODE + 10}
              y={n.ly - 3}
              textAnchor={n.side === 'left' ? 'end' : 'start'}
              fontSize="13"
              fontWeight="600"
              fill="var(--d-text)"
            >
              {labelOf(n.name)}
            </text>
            <text
              x={n.side === 'left' ? n.x - 10 : n.x + NODE + 10}
              y={n.ly + 13}
              textAnchor={n.side === 'left' ? 'end' : 'start'}
              fontSize="12"
              fill="var(--d-text-3)"
              className="d-num"
            >
              {fmt(n.value, currency)} · {pctOf(n.pct)}%
            </text>
          </g>
        ))}
      </svg>
    </div>
  )
}
