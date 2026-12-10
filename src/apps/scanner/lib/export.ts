import { PDFDocument } from 'pdf-lib'

/** A finished page, already encoded as JPEG in the browser. */
export interface ScannedPage {
  jpeg: Uint8Array
  width: number
  height: number
}

export type PageFormat = 'a4' | 'photo'

const A4 = { w: 595.28, h: 841.89 }

/**
 * Builds a PDF from scanned pages. 'a4': each page on an A4 sheet (portrait or
 * landscape to match), scaled to fit and centred. 'photo': page size follows
 * the scan, 21 cm wide.
 */
export async function scansToPdf(pages: ScannedPage[], format: PageFormat, title = 'Scansione'): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(title)
  pdf.setProducer('root / scanner')
  pdf.setCreator('root / scanner — https://root-local.github.io')
  for (const p of pages) {
    const img = await pdf.embedJpg(p.jpeg)
    const landscape = p.width > p.height
    let pw: number, ph: number
    if (format === 'a4') {
      pw = landscape ? A4.h : A4.w
      ph = landscape ? A4.w : A4.h
    } else {
      pw = landscape ? A4.h : A4.w
      ph = (pw * p.height) / p.width
    }
    const s = Math.min(pw / p.width, ph / p.height)
    const w = p.width * s
    const h = p.height * s
    const page = pdf.addPage([pw, ph])
    page.drawImage(img, { x: (pw - w) / 2, y: (ph - h) / 2, width: w, height: h })
  }
  return pdf.save()
}
