import { PDFDocument } from 'pdf-lib'

/** Browser-only helpers that need page rendering (pdf.js, loaded on demand). */

const loadPdfJs = () => import('@root/pdfjs')

/** Keeps one pdf.js document open per source, for thumbnails and page views. */
export class PdfRenderer {
  private docs = new Map<string, Promise<import('@root/pdfjs').PdfJsDoc>>()

  private open(id: string, bytes: Uint8Array) {
    let d = this.docs.get(id)
    if (!d) {
      d = loadPdfJs().then((m) => m.openPdfJs(bytes))
      this.docs.set(id, d)
    }
    return d
  }

  async render(id: string, bytes: Uint8Array, index: number, width: number, extraRotation = 0, type: 'image/jpeg' | 'image/png' = 'image/jpeg'): Promise<string> {
    const { renderPage } = await loadPdfJs()
    const canvas = await renderPage(await this.open(id, bytes), index + 1, { width, extraRotation })
    const url = canvas.toDataURL(type, 0.8)
    canvas.width = canvas.height = 0
    return url
  }

  forget(id: string) {
    void this.docs.get(id)?.then((d) => d.loadingTask.destroy())
    this.docs.delete(id)
  }

  dispose() {
    for (const id of [...this.docs.keys()]) this.forget(id)
  }
}

export type CompressLevel = 'light' | 'strong'
const LEVELS: Record<CompressLevel, { dpi: number; quality: number }> = {
  light: { dpi: 150, quality: 0.75 },
  strong: { dpi: 100, quality: 0.55 },
}

/**
 * Rebuilds the PDF with every page as a JPEG image. Usually much smaller for
 * scans and photos, but text is no longer selectable or searchable.
 */
export async function compressPdf(bytes: Uint8Array, level: CompressLevel, onProgress?: (done: number, total: number) => void): Promise<Uint8Array> {
  const { openPdfJs, renderPage } = await loadPdfJs()
  const { dpi, quality } = LEVELS[level]
  const doc = await openPdfJs(bytes)
  const out = await PDFDocument.create()
  try {
    for (let n = 1; n <= doc.numPages; n++) {
      const page = await doc.getPage(n)
      const vp = page.getViewport({ scale: 1 }) // includes the page's own rotation
      const canvas = await renderPage(doc, n, { scale: dpi / 72, maxPixels: 12_000_000 })
      const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', quality))
      if (!blob) throw new Error('Encoding failed')
      const img = await out.embedJpg(new Uint8Array(await blob.arrayBuffer()))
      out.addPage([vp.width, vp.height]).drawImage(img, { x: 0, y: 0, width: vp.width, height: vp.height })
      canvas.width = canvas.height = 0
      onProgress?.(n, doc.numPages)
    }
  } finally {
    void doc.loadingTask.destroy()
  }
  out.setProducer('root / pdf')
  return out.save()
}

/** Decodes any image the browser can read (JPEG, PNG, WebP, HEIC on Safari…) for embedding. */
export async function imageFileToEmbeddable(file: Blob): Promise<{ bytes: Uint8Array; kind: 'jpg' | 'png'; width: number; height: number }> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    const max = 3000
    const s = Math.min(1, max / Math.max(bmp.width, bmp.height))
    const canvas = document.createElement('canvas')
    canvas.width = Math.round(bmp.width * s)
    canvas.height = Math.round(bmp.height * s)
    canvas.getContext('2d')?.drawImage(bmp, 0, 0, canvas.width, canvas.height)
    const isPng = file.type === 'image/png'
    const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, isPng ? 'image/png' : 'image/jpeg', 0.9))
    if (!blob) throw new Error('Encoding failed')
    return { bytes: new Uint8Array(await blob.arrayBuffer()), kind: isPng ? 'png' : 'jpg', width: canvas.width, height: canvas.height }
  } finally {
    bmp.close()
  }
}

/** Renders a line of text to a transparent PNG (for date/name stamps). */
export async function textToPng(text: string): Promise<{ png: Uint8Array; aspect: number }> {
  const size = 96
  const font = `${size}px Helvetica, Arial, sans-serif`
  const c = document.createElement('canvas')
  const ctx = c.getContext('2d')!
  ctx.font = font
  const w = Math.ceil(ctx.measureText(text).width) + 8
  c.width = Math.max(1, w)
  c.height = Math.round(size * 1.3)
  ctx.font = font
  ctx.fillStyle = '#111111'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, 4, c.height / 2)
  const blob = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/png'))
  return { png: new Uint8Array(await blob!.arrayBuffer()), aspect: c.width / c.height }
}

/** Crops a drawn signature canvas to its ink and returns a transparent PNG. */
export async function trimSignature(canvas: HTMLCanvasElement): Promise<{ png: Uint8Array; aspect: number } | null> {
  const ctx = canvas.getContext('2d')!
  const { width: w, height: h } = canvas
  const d = ctx.getImageData(0, 0, w, h).data
  let x0 = w, y0 = h, x1 = -1, y1 = -1
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++)
      if (d[(y * w + x) * 4 + 3]! > 10) {
        if (x < x0) x0 = x
        if (x > x1) x1 = x
        if (y < y0) y0 = y
        if (y > y1) y1 = y
      }
  if (x1 < 0) return null
  const pad = 6
  x0 = Math.max(0, x0 - pad); y0 = Math.max(0, y0 - pad)
  x1 = Math.min(w - 1, x1 + pad); y1 = Math.min(h - 1, y1 + pad)
  const out = document.createElement('canvas')
  out.width = x1 - x0 + 1
  out.height = y1 - y0 + 1
  out.getContext('2d')!.drawImage(canvas, x0, y0, out.width, out.height, 0, 0, out.width, out.height)
  const blob = await new Promise<Blob | null>((res) => out.toBlob(res, 'image/png'))
  return { png: new Uint8Array(await blob!.arrayBuffer()), aspect: out.width / out.height }
}
