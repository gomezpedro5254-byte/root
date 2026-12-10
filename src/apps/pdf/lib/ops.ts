import { degrees, PDFDocument } from 'pdf-lib'
import { zipStored } from '@root/zip'

/**
 * PDF operations for root / pdf, all done locally with pdf-lib.
 * Every input (PDF or image) becomes a "source" PDF; the user works on a flat
 * list of page references that can come from any source.
 */

export interface Source {
  id: string
  name: string
  bytes: Uint8Array
  pageCount: number
  /** Size of each page in points as displayed by its own /Rotate (width, height). */
  sizes: Array<[number, number]>
}

/**
 * Something placed on a page (signature, text…), stored as a PNG.
 * Position and size are fractions of the page *as displayed* (after rotation):
 * u,v = top-left corner, w,h = size.
 */
export interface Stamp {
  id: string
  png: Uint8Array
  u: number
  v: number
  w: number
  h: number
}

export interface PageRef {
  id: string
  sourceId: string
  /** 0-based page index in the source. */
  index: number
  /** Extra rotation chosen by the user (0, 90, 180, 270), added to the page's own. */
  rotation: number
  stamps: Stamp[]
}

export class EncryptedPdfError extends Error {}

const norm = (deg: number) => (((Math.round(deg / 90) * 90) % 360) + 360) % 360

/** Loads a PDF and reads its page sizes. Throws EncryptedPdfError for password-protected files. */
export async function inspectPdf(bytes: Uint8Array): Promise<Array<[number, number]>> {
  try {
    const doc = await PDFDocument.load(bytes, { updateMetadata: false })
    return doc.getPages().map((p) => {
      const { width, height } = p.getCropBox()
      return norm(p.getRotation().angle) % 180 === 0 ? [width, height] : [height, width]
    })
  } catch (e) {
    if (e instanceof Error && /encrypt/i.test(e.message)) throw new EncryptedPdfError(e.message)
    throw e
  }
}

/** Display size of a page after the user's extra rotation. */
export function displaySize(src: Source, ref: PageRef): [number, number] {
  const [w, h] = src.sizes[ref.index] ?? [595, 842]
  return ref.rotation % 180 === 0 ? [w, h] : [h, w]
}

/**
 * Keeps stamps in place when a page is rotated by `delta` (±90 or 180):
 * they follow the page, stay upright and keep their real size.
 * W×H is the displayed page size *before* the rotation.
 */
export function rotateStamps(stamps: Stamp[], delta: number, W: number, H: number): Stamp[] {
  const d = norm(delta)
  if (d === 0) return stamps
  return stamps.map((s) => {
    const cu = s.u + s.w / 2
    const cv = s.v + s.h / 2
    const quarter = d % 180 !== 0
    const w = quarter ? (s.w * W) / H : s.w
    const h = quarter ? (s.h * H) / W : s.h
    const [nu, nv] = d === 90 ? [1 - cv, cu] : d === 270 ? [cv, 1 - cu] : [1 - cu, 1 - cv]
    const clamp = (x: number, size: number) => Math.min(Math.max(0, x), Math.max(0, 1 - size))
    return { ...s, w, h, u: clamp(nu - w / 2, w), v: clamp(nv - h / 2, h) }
  })
}

const A4 = { w: 595.28, h: 841.89 }

/** Wraps a JPEG or PNG in a one-page PDF (A4, image fitted with a small margin). */
export async function imageToPdf(bytes: Uint8Array, kind: 'jpg' | 'png', px: { width: number; height: number }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  const img = kind === 'jpg' ? await pdf.embedJpg(bytes) : await pdf.embedPng(bytes)
  const landscape = px.width > px.height
  const pw = landscape ? A4.h : A4.w
  const ph = landscape ? A4.w : A4.h
  const margin = 14
  const s = Math.min((pw - 2 * margin) / px.width, (ph - 2 * margin) / px.height)
  const w = px.width * s
  const h = px.height * s
  pdf.addPage([pw, ph]).drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
  return pdf.save()
}

export interface Box {
  x: number
  y: number
  width: number
  height: number
}

/**
 * Where to draw a stamp in PDF user space so that it appears upright at
 * (u,v,w,h) on the page as displayed with total rotation `r` (clockwise).
 * Returns the anchor (the stamp's own bottom-left corner), its size in points
 * and the counter-clockwise rotation to apply.
 */
export function stampPlacement(r: number, crop: Box, s: Pick<Stamp, 'u' | 'v' | 'w' | 'h'>) {
  const rot = norm(r)
  const W = rot % 180 === 0 ? crop.width : crop.height
  const H = rot % 180 === 0 ? crop.height : crop.width
  // Bottom-left corner of the stamp, in displayed fractions (top-down).
  const u = s.u
  const v = s.v + s.h
  // Back to the unrotated page (fractions, top-down).
  const [x, y] =
    rot === 0 ? [u, v] : rot === 90 ? [v, 1 - u] : rot === 180 ? [1 - u, 1 - v] : [1 - v, u]
  return {
    x: crop.x + x * crop.width,
    y: crop.y + (1 - y) * crop.height,
    width: s.w * W,
    height: s.h * H,
    rotate: rot,
  }
}

/** Builds a new PDF from page references (merge, reorder, rotate, delete, stamps). */
export async function buildPdf(sources: Map<string, Source>, pages: PageRef[], title?: string): Promise<Uint8Array> {
  const out = await PDFDocument.create()
  const loaded = new Map<string, PDFDocument>()
  for (const ref of pages) {
    const src = sources.get(ref.sourceId)
    if (!src) continue
    let doc = loaded.get(src.id)
    if (!doc) {
      doc = await PDFDocument.load(src.bytes, { updateMetadata: false })
      loaded.set(src.id, doc)
    }
    const [page] = await out.copyPages(doc, [ref.index])
    if (!page) continue
    const total = norm(page.getRotation().angle + ref.rotation)
    page.setRotation(degrees(total))
    out.addPage(page)
    if (ref.stamps.length) {
      const crop = page.getCropBox()
      for (const st of ref.stamps) {
        const img = await out.embedPng(st.png)
        const p = stampPlacement(total, crop, st)
        page.drawImage(img, { x: p.x, y: p.y, width: p.width, height: p.height, rotate: degrees(p.rotate) })
      }
    }
  }
  if (title) out.setTitle(title)
  out.setProducer('root / pdf')
  out.setCreator('root / pdf — https://root-local.github.io')
  return out.save()
}

/** One PDF per page, packed in a ZIP. */
export async function splitToZip(sources: Map<string, Source>, pages: PageRef[], baseName: string): Promise<Uint8Array> {
  const files: Array<[string, Uint8Array]> = []
  const digits = String(pages.length).length
  for (let i = 0; i < pages.length; i++) {
    const bytes = await buildPdf(sources, [pages[i]!])
    files.push([`${baseName}-${String(i + 1).padStart(digits, '0')}.pdf`, bytes])
  }
  return zipStored(files)
}

export function baseName(fileName: string): string {
  return (fileName.replace(/\.[^.]+$/, '').replace(/[^\p{L}\p{N}._ -]+/gu, '-').trim() || 'documento').slice(0, 60)
}
