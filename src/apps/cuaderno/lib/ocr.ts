/**
 * Reads the text of photos and PDFs on the device.
 * - PDFs with real text: pdf.js (no recognition needed).
 * - Photos and scanned PDFs: Tesseract.js (it/de/fr), whose worker, engine and
 *   language data are files of this site (cuaderno/tess/). Nothing is uploaded:
 *   the image goes to a worker inside the browser as a canvas.
 * Only the text is kept; the photo itself is never stored.
 */
import { openPdfJs, renderPage } from '@root/pdfjs'
import { amounts, looksReadable } from './parse'

const MAX_FILES = 8
const MAX_PDF_PAGES = 6

export type Progress = (phase: 'prepare' | 'read', ratio: number) => void

export const canReadPhotos = () => typeof WebAssembly === 'object' && typeof Worker !== 'undefined'
const isPdf = (f: File) => f.type === 'application/pdf' || /\.pdf$/i.test(f.name)
const tessUrl = (p: string) => new URL(`tess/${p}`, document.baseURI).href

type TessWorker = Awaited<ReturnType<typeof import('tesseract.js')['createWorker']>>
let worker: TessWorker | null = null
let cancelled = false
let cancelHook: (() => void) | null = null

async function getWorker(progress?: Progress): Promise<TessWorker> {
  if (worker) return worker
  const { createWorker } = await import('tesseract.js')
  worker = await createWorker('ita+deu+fra', 1, {
    workerPath: tessUrl('worker.min.js'),
    corePath: tessUrl('core'),
    langPath: tessUrl('lang'),
    gzip: true,
    // A plain same-origin worker (no blob: URL), allowed by worker-src 'self'.
    workerBlobURL: false,
    // The service worker keeps these files; no second copy in IndexedDB.
    cacheMethod: 'none',
    logger: (m: { status?: string; progress?: number }) => {
      if (!progress) return
      if (m.status === 'recognizing text') progress('read', m.progress ?? 0)
      else if (/load|init/i.test(m.status ?? '')) progress('prepare', 0)
    },
  })
  return worker
}

async function stopWorker() {
  const w = worker
  worker = null
  if (w) await w.terminate().catch(() => {})
}

export async function cancelReading() {
  cancelled = true
  cancelHook?.()
  await stopWorker()
}

/* ---- image preparation ---- */

async function loadImage(file: Blob): Promise<ImageBitmap | HTMLImageElement> {
  try {
    return await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    /* fall back */
  }
  const url = URL.createObjectURL(file)
  try {
    return await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => resolve(img)
      img.onerror = () => reject(new Error('image'))
      img.src = url
    })
  } finally {
    setTimeout(() => URL.revokeObjectURL(url), 4000)
  }
}

/** Scales to a size Tesseract reads well: small photos up, huge ones down. */
function scaled(src: CanvasImageSource, w: number, h: number, max = 2400): HTMLCanvasElement {
  const big = Math.max(w, h)
  const k = big > max ? max / big : big < 1400 ? Math.min(2.5, 1700 / big) : 1
  const c = document.createElement('canvas')
  c.width = Math.round(w * k)
  c.height = Math.round(h * k)
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(src, 0, 0, c.width, c.height)
  return c
}

/**
 * Grey + contrast stretch; with `threshold`, an adaptive black/white pass
 * (for photos with shadows), tried when the first reading is poor.
 */
function enhance(c: HTMLCanvasElement, threshold: boolean): HTMLCanvasElement {
  const { width: w, height: h } = c
  const ctx = c.getContext('2d', { willReadFrequently: true })!
  const img = ctx.getImageData(0, 0, w, h)
  const px = img.data
  const grey = new Uint8ClampedArray(w * h)
  const hist = new Uint32Array(256)
  for (let i = 0, j = 0; i < px.length; i += 4, j++) {
    const g = Math.round(px[i]! * 0.299 + px[i + 1]! * 0.587 + px[i + 2]! * 0.114)
    grey[j] = g
    hist[g]!++
  }
  const total = w * h
  let acc = 0
  let lo = 0
  let hi = 255
  for (let i = 0; i < 256; i++) if ((acc += hist[i]!) >= total * 0.003) { lo = i; break }
  acc = 0
  for (let i = 0; i < 256; i++) if ((acc += hist[i]!) >= total * 0.85) { hi = i; break }
  if (hi - lo < 60) lo = Math.max(0, hi - 120)
  const range = Math.max(40, hi - lo)
  if (threshold) {
    const W = w + 1
    const integral = new Float64Array(W * (h + 1))
    for (let y = 0; y < h; y++) {
      let row = 0
      for (let x = 0; x < w; x++) {
        row += grey[y * w + x]!
        integral[(y + 1) * W + x + 1] = integral[y * W + x + 1]! + row
      }
    }
    const r = Math.max(12, Math.round(Math.min(w, h) / 24))
    for (let y = 0; y < h; y++) {
      const y0 = Math.max(0, y - r)
      const y1 = Math.min(h, y + r + 1)
      for (let x = 0; x < w; x++) {
        const x0 = Math.max(0, x - r)
        const x1 = Math.min(w, x + r + 1)
        const mean = (integral[y1 * W + x1]! - integral[y0 * W + x1]! - integral[y1 * W + x0]! + integral[y0 * W + x0]!) / ((x1 - x0) * (y1 - y0))
        const v = grey[y * w + x]! < mean * 0.88 ? 0 : 255
        const k = (y * w + x) * 4
        px[k] = px[k + 1] = px[k + 2] = v
      }
    }
  } else {
    for (let i = 0, j = 0; i < px.length; i += 4, j++) {
      const v = Math.max(0, Math.min(255, Math.round(((grey[j]! - lo) * 255) / range)))
      px[i] = px[i + 1] = px[i + 2] = v
    }
  }
  ctx.putImageData(img, 0, 0)
  return c
}

function copy(c: HTMLCanvasElement) {
  return scaled(c, c.width, c.height)
}

/* ---- PDF ---- */

type Page = { text: string } | { canvas: HTMLCanvasElement }

interface TextItem {
  str?: string
  transform?: number[]
}

/** Rebuilds lines from pdf.js text items (same baseline → same line). */
function pdfLines(items: TextItem[]): string {
  const rows: { y: number; cells: { x: number; s: string }[] }[] = []
  for (const it of items) {
    if (!it.str?.trim() || !it.transform) continue
    const y = Math.round(it.transform[5]! / 3)
    let row = rows.find((r) => Math.abs(r.y - y) <= 1)
    if (!row) rows.push((row = { y, cells: [] }))
    row.cells.push({ x: it.transform[4]!, s: it.str })
  }
  return rows
    .sort((a, b) => b.y - a.y)
    .map((r) =>
      r.cells
        .sort((a, b) => a.x - b.x)
        .map((c) => c.s)
        .join(' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .join('\n')
}

async function pdfPages(file: File): Promise<Page[]> {
  const doc = await openPdfJs(new Uint8Array(await file.arrayBuffer()))
  const out: Page[] = []
  try {
    for (let n = 1; n <= Math.min(doc.numPages, MAX_PDF_PAGES); n++) {
      const page = await doc.getPage(n)
      const text = pdfLines((await page.getTextContent()).items as TextItem[])
      page.cleanup()
      // A scanned PDF has (almost) no text: read its image instead.
      if (text.replace(/\s/g, '').length >= 40) out.push({ text })
      else out.push({ canvas: await renderPage(doc, n, { width: 2000 }) })
    }
  } finally {
    await doc.loadingTask.destroy()
  }
  return out
}

async function imagePage(file: File): Promise<Page[]> {
  const img = await loadImage(file)
  const w = 'naturalWidth' in img ? img.naturalWidth : img.width
  const h = 'naturalHeight' in img ? img.naturalHeight : img.height
  const c = scaled(img, w, h)
  if ('close' in img) img.close()
  return [{ canvas: c }]
}

/** Text of up to 8 photos / PDFs, pages joined by new lines. Throws 'cancelled'. */
export async function readFiles(files: File[], progress?: Progress): Promise<string> {
  cancelled = false
  const abort = new Promise<never>((_, reject) => {
    cancelHook = () => reject(new Error('cancelled'))
  })
  abort.catch(() => {})
  const race = <T>(p: Promise<T>) => Promise.race([p, abort])
  const check = () => {
    if (cancelled) throw new Error('cancelled')
  }
  const texts: string[] = []
  try {
    for (const f of files.slice(0, MAX_FILES)) {
      const pages = await race(isPdf(f) ? pdfPages(f) : imagePage(f))
      check()
      for (const p of pages) {
        if ('text' in p) {
          texts.push(p.text)
          continue
        }
        const w = await race(getWorker(progress))
        check()
        const started = Date.now()
        await w.setParameters({ tessedit_pageseg_mode: '4' as never, preserve_interword_spaces: '1', user_defined_dpi: '300' })
        let text = String((await race(w.recognize(enhance(copy(p.canvas), false)))).data.text ?? '')
        check()
        // Poor result and not too slow: try once more in black and white.
        const letters = (text.match(/[A-Za-z0-9]/g) ?? []).length
        if (!looksReadable(text) && Date.now() - started < 25_000 && letters >= 25) {
          await w.setParameters({ tessedit_pageseg_mode: '6' as never })
          const second = String((await race(w.recognize(enhance(copy(p.canvas), true)))).data.text ?? '')
          check()
          if (looksReadable(second) || amounts(second).length > amounts(text).length) text = second
        }
        texts.push(text)
      }
    }
  } catch (e) {
    throw cancelled ? new Error('cancelled') : e
  } finally {
    cancelHook = null
    await stopWorker()
  }
  return texts.join('\n')
}
