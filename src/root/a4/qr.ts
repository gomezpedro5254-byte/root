import QRCode from 'qrcode'

export interface QrMatrix {
  size: number
  /** row-major, 1 = dark module */
  data: Uint8Array
}

/**
 * Encodes the payload as a single UTF-8 byte segment with error correction
 * level M, as required by the Swiss QR Code specification.
 */
export function makeQrMatrix(payload: string): QrMatrix {
  const bytes = new TextEncoder().encode(payload)
  const qr = QRCode.create([{ data: bytes, mode: 'byte' }], { errorCorrectionLevel: 'M' })
  return { size: qr.modules.size, data: qr.modules.data }
}

/**
 * Merges dark modules into horizontal runs: far fewer shapes to draw in SVG/PDF.
 * Coordinates are in module units.
 */
export function qrRuns(m: QrMatrix): Array<{ x: number; y: number; w: number }> {
  const runs: Array<{ x: number; y: number; w: number }> = []
  for (let y = 0; y < m.size; y++) {
    let x = 0
    while (x < m.size) {
      if (m.data[y * m.size + x]) {
        const start = x
        while (x < m.size && m.data[y * m.size + x]) x++
        runs.push({ x: start, y, w: x - start })
      } else x++
    }
  }
  return runs
}
