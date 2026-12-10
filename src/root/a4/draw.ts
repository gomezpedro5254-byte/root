import type { QrMatrix } from './qr'

/**
 * A tiny, renderer-agnostic drawing list. All coordinates in millimetres,
 * origin top-left, y = text baseline. The same list is rendered to SVG
 * (live preview + print) and to PDF (download), so both are identical.
 */

export type Color = 'ink' | 'muted' | 'line' | 'accent' | 'white' | 'band'

export const COLORS: Record<Color, string> = {
  ink: '#111111',
  muted: '#6B6B6B',
  line: '#BDBDBD',
  accent: '#D52B1E',
  white: '#FFFFFF',
  band: '#F1F1EF',
}

export type Op =
  | {
      t: 'text'
      x: number
      y: number
      s: string
      size: number
      bold?: boolean
      align?: 'left' | 'right'
      color?: Color
    }
  | { t: 'line'; x1: number; y1: number; x2: number; y2: number; w: number; dash?: [number, number]; color?: Color }
  | { t: 'rect'; x: number; y: number; w: number; h: number; fill: Color }
  /** Corner marks used for empty amount / debtor boxes on the payment part. */
  | { t: 'corners'; x: number; y: number; w: number; h: number }
  /** Swiss QR code incl. the Swiss cross, `size` = side in mm without quiet zone. */
  | { t: 'qr'; x: number; y: number; size: number; matrix: QrMatrix }
  /** Raster picture (JPEG or PNG data URL), drawn into the box. */
  | { t: 'image'; x: number; y: number; w: number; h: number; src: string }

export interface Page {
  ops: Op[]
}

export const A4 = { w: 210, h: 297 } as const
