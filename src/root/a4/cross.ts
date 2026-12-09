import type { Color } from './draw'

/**
 * Swiss cross overlay: 7 × 7 mm, centred on the QR code.
 * White frame, black square, white cross (arm ratio of the Swiss flag).
 */
export function crossGeometry(qrX: number, qrY: number, qrSize: number) {
  const size = 7
  const x = qrX + (qrSize - size) / 2
  const y = qrY + (qrSize - size) / 2
  const border = 0.5
  const inner = size - 2 * border
  const arm = inner * 0.19 // arm thickness
  const len = inner * 0.62 // cross extent
  const cx = x + size / 2
  const cy = y + size / 2
  const parts: Array<{ x: number; y: number; w: number; h: number; fill: Color }> = [
    { x, y, w: size, h: size, fill: 'white' },
    { x: x + border, y: y + border, w: inner, h: inner, fill: 'ink' },
    { x: cx - arm / 2, y: cy - len / 2, w: arm, h: len, fill: 'white' },
    { x: cx - len / 2, y: cy - arm / 2, w: len, h: arm, fill: 'white' },
  ]
  return parts
}
