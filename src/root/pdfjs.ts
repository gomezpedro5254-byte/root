/**
 * Local PDF rendering with Mozilla pdf.js, for previews and rasterising.
 * Documents are always passed as bytes: pdf.js never loads anything from
 * the network here (and the CSP `connect-src 'none'` would block it anyway).
 * WebAssembly decoders are disabled, so no extra files are ever requested.
 */
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfJsDoc = pdfjs.PDFDocumentProxy

export async function openPdfJs(bytes: Uint8Array): Promise<PdfJsDoc> {
  return pdfjs.getDocument({
    // pdf.js transfers the buffer to its worker: give it a copy.
    data: bytes.slice(),
    useWasm: false,
    useSystemFonts: true,
    enableXfa: false,
    stopAtErrors: false,
  }).promise
}

/** Renders a page (1-based) to a canvas. `rotation` is added to the page's own /Rotate. */
export async function renderPage(
  doc: PdfJsDoc,
  pageNumber: number,
  opts: { width?: number; scale?: number; extraRotation?: number; maxPixels?: number } = {},
): Promise<HTMLCanvasElement> {
  const page = await doc.getPage(pageNumber)
  const rotation = (((page.rotate + (opts.extraRotation ?? 0)) % 360) + 360) % 360
  const base = page.getViewport({ scale: 1, rotation })
  let scale = opts.scale ?? (opts.width ? opts.width / base.width : 1)
  const maxPixels = opts.maxPixels ?? 16_000_000
  if (base.width * base.height * scale * scale > maxPixels) scale = Math.sqrt(maxPixels / (base.width * base.height))
  const viewport = page.getViewport({ scale, rotation })
  const canvas = document.createElement('canvas')
  canvas.width = Math.max(1, Math.floor(viewport.width))
  canvas.height = Math.max(1, Math.floor(viewport.height))
  const ctx = canvas.getContext('2d')
  if (ctx) {
    ctx.fillStyle = '#ffffff'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  await page.render({ canvas, viewport }).promise
  page.cleanup()
  return canvas
}
