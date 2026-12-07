/** One layer of a picture, drawn by render in its order. */
export interface Layer {
  kind: 'solid' | 'glass' | 'glyph' | 'plain'
  /** The shape, in the 128 box. */
  d?: string
  /** A transform for the shape. */
  t?: string
  /** The thickness showing behind it. */
  depth?: [number, number]
  /** A solid's gradient. */
  tone?: 'deep' | 'mid' | 'soft' | 'light'
  /** How milky a pane is, 0-1. */
  frost?: number
  /** A glyph's name, or its own markup. */
  g?: string
  /** A glyph's centre. */
  x?: number
  y?: number
  /** A glyph's scale: 1 is 24 units across. */
  s?: number
  /** A glyph's stroke width, before scaling. */
  w?: number
  /** A glyph's colour. */
  ink?: 'deep' | 'white' | 'mid'
  /** Raw markup for a plain layer, with {deep} etc. filled in. */
  svg?: string
}

export const S = (d: string, o: Partial<Layer> = {}): Layer => ({ kind: 'solid', d, ...o })
export const G = (d: string, o: Partial<Layer> = {}): Layer => ({ kind: 'glass', d, ...o })
export const Y = (g: string, o: Partial<Layer> = {}): Layer => ({ kind: 'glyph', g, ...o })
export const X = (svg: string): Layer => ({ kind: 'plain', svg })
