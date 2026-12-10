import { PDFDocument, rgb, StandardFonts, type PDFFont, type PDFImage, type PDFPage } from 'pdf-lib'
import { A4, COLORS, type Color, type Page } from './draw'
import { PT_TO_MM, textWidthMm } from './fonts'
import { qrRuns } from './qr'
import { crossGeometry } from './cross'
import { dataUrlBytes } from './dataUrl'

/** Renders the drawing list to a vector PDF, entirely in the browser. */

const MM = 1 / PT_TO_MM // mm → pt

function color(c: Color) {
  const hex = COLORS[c]
  return rgb(parseInt(hex.slice(1, 3), 16) / 255, parseInt(hex.slice(3, 5), 16) / 255, parseInt(hex.slice(5, 7), 16) / 255)
}

function drawPage(page: PDFPage, p: Page, regular: PDFFont, bold: PDFFont, images: Map<string, PDFImage>) {
  const X = (mm: number) => mm * MM
  const Y = (mm: number) => (A4.h - mm) * MM
  const rect = (x: number, y: number, w: number, h: number, c: Color) =>
    page.drawRectangle({ x: X(x), y: Y(y + h), width: w * MM, height: h * MM, color: color(c), borderWidth: 0 })

  for (const op of p.ops) {
    switch (op.t) {
      case 'text': {
        if (!op.s) break
        const width = textWidthMm(op.s, op.size, op.bold)
        const x = op.align === 'right' ? op.x - width : op.x
        page.drawText(op.s, { x: X(x), y: Y(op.y), size: op.size, font: op.bold ? bold : regular, color: color(op.color ?? 'ink') })
        break
      }
      case 'line':
        page.drawLine({
          start: { x: X(op.x1), y: Y(op.y1) },
          end: { x: X(op.x2), y: Y(op.y2) },
          thickness: op.w * MM,
          color: color(op.color ?? 'ink'),
          dashArray: op.dash ? [op.dash[0] * MM, op.dash[1] * MM] : undefined,
        })
        break
      case 'rect':
        rect(op.x, op.y, op.w, op.h, op.fill)
        break
      case 'corners': {
        const k = 3
        const w = 0.25
        const seg = (x1: number, y1: number, x2: number, y2: number) =>
          page.drawLine({ start: { x: X(x1), y: Y(y1) }, end: { x: X(x2), y: Y(y2) }, thickness: w * MM, color: color('ink') })
        const { x, y, w: bw, h } = op
        seg(x, y, x + k, y), seg(x, y, x, y + k)
        seg(x + bw, y, x + bw - k, y), seg(x + bw, y, x + bw, y + k)
        seg(x, y + h, x + k, y + h), seg(x, y + h, x, y + h - k)
        seg(x + bw, y + h, x + bw - k, y + h), seg(x + bw, y + h, x + bw, y + h - k)
        break
      }
      case 'image': {
        const img = images.get(op.src)
        if (img) page.drawImage(img, { x: X(op.x), y: Y(op.y + op.h), width: op.w * MM, height: op.h * MM })
        break
      }
      case 'qr': {
        const m = op.size / op.matrix.size
        for (const r of qrRuns(op.matrix)) rect(op.x + r.x * m, op.y + r.y * m, r.w * m + 0.001, m + 0.001, 'ink')
        for (const c of crossGeometry(op.x, op.y, op.size)) rect(c.x, c.y, c.w, c.h, c.fill)
        break
      }
    }
  }
}

async function embedDataUrl(pdf: PDFDocument, src: string): Promise<PDFImage | null> {
  const d = dataUrlBytes(src)
  if (!d) return null
  return d.type === 'jpeg' ? pdf.embedJpg(d.bytes) : pdf.embedPng(d.bytes)
}

export async function renderPdf(pages: Page[], meta: { title: string; author: string; creator?: string }): Promise<Uint8Array> {
  const pdf = await PDFDocument.create()
  pdf.setTitle(meta.title)
  pdf.setAuthor(meta.author)
  pdf.setCreator(meta.creator ?? 'root / qr-bill')
  pdf.setProducer(`${meta.creator ?? 'root / qr-bill'} (client-side, pdf-lib)`)
  const regular = await pdf.embedFont(StandardFonts.Helvetica)
  const bold = await pdf.embedFont(StandardFonts.HelveticaBold)
  const images = new Map<string, PDFImage>()
  for (const p of pages)
    for (const op of p.ops)
      if (op.t === 'image' && !images.has(op.src)) {
        const img = await embedDataUrl(pdf, op.src)
        if (img) images.set(op.src, img)
      }
  for (const p of pages) drawPage(pdf.addPage([A4.w * MM, A4.h * MM]), p, regular, bold, images)
  return pdf.save()
}
