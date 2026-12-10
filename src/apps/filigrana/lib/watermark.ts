/**
 * root / filigrana — pure geometry for the repeated diagonal watermark and the
 * black boxes that hide data. No DOM here, so it is unit-tested in Node.
 */

export type MarkColor = 'gray' | 'red' | 'blue'
export type MarkSize = 's' | 'm' | 'l'

export const MARK_COLORS: Record<MarkColor, string> = { gray: '#4A4A4A', red: '#D52B1E', blue: '#1F4FB8' }
/** Font size as a fraction of the shorter image side. */
export const MARK_SIZES: Record<MarkSize, number> = { s: 0.032, m: 0.045, l: 0.064 }
export const MARK_ANGLE = -30

/** Rectangle in fractions (0–1) of the image, so it survives any resolution. */
export interface Box {
  x: number
  y: number
  w: number
  h: number
}

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))

/** Box spanned by two dragged points, clamped to the image. */
export function boxFrom(a: { x: number; y: number }, b: { x: number; y: number }): Box {
  const x1 = clamp01(Math.min(a.x, b.x))
  const y1 = clamp01(Math.min(a.y, b.y))
  const x2 = clamp01(Math.max(a.x, b.x))
  const y2 = clamp01(Math.max(a.y, b.y))
  return { x: x1, y: y1, w: x2 - x1, h: y2 - y1 }
}

/** Ignores accidental clicks (boxes thinner than 0.8 % of the image). */
export function isUsableBox(b: Box): boolean {
  return b.w >= 0.008 && b.h >= 0.008
}

export function fontPx(width: number, height: number, size: MarkSize): number {
  return Math.max(12, Math.round(Math.min(width, height) * MARK_SIZES[size]))
}

/**
 * Text positions (left end of each line, vertical middle) in a coordinate
 * system centred on the image and rotated by the watermark angle. Rows are
 * staggered and cover the whole rotated image, corners included.
 */
export function tilePositions(width: number, height: number, textWidth: number, font: number): Array<{ x: number; y: number }> {
  const reach = Math.hypot(width, height) / 2 + font
  const rowStep = font * 3.2
  const colStep = textWidth + font * 2.5
  const out: Array<{ x: number; y: number }> = []
  let row = 0
  for (let y = -reach; y <= reach; y += rowStep, row++) {
    const offset = (row % 2) * (colStep / 2)
    for (let x = -reach - colStep + offset; x <= reach; x += colStep) out.push({ x, y })
  }
  return out
}

/** "10.12.2026" */
export function swissDate(d = new Date()): string {
  return `${String(d.getDate()).padStart(2, '0')}.${String(d.getMonth() + 1).padStart(2, '0')}.${d.getFullYear()}`
}

/** Keeps the watermark on one line and readable. */
export function cleanPurpose(s: string): string {
  return s.replace(/\s+/g, ' ').trim().slice(0, 80)
}
