import { describe, expect, it } from 'vitest'
import { degrees, PDFDocument, StandardFonts } from 'pdf-lib'
import { baseName, buildPdf, rotateStamps, EncryptedPdfError, imageToPdf, inspectPdf, splitToZip, stampPlacement, type PageRef, type Source, type Stamp } from './ops'

async function makePdf(n: number, size: [number, number] = [595, 842], rotate = 0): Promise<Uint8Array> {
  const doc = await PDFDocument.create()
  const font = await doc.embedFont(StandardFonts.Helvetica)
  for (let i = 0; i < n; i++) {
    const p = doc.addPage(size)
    p.drawText(`Page ${i + 1}`, { x: 50, y: 700, size: 30, font })
    if (rotate) p.setRotation(degrees(rotate))
  }
  return doc.save()
}

// 1×1 transparent PNG
const PNG = Uint8Array.from(atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII='), (c) => c.charCodeAt(0))

const ref = (sourceId: string, index: number, rotation = 0): PageRef => ({ id: `${sourceId}-${index}`, sourceId, index, rotation, stamps: [] })

describe('root / pdf', () => {
  it('merges, reorders and drops pages', async () => {
    const a: Source = { id: 'a', name: 'a.pdf', bytes: await makePdf(3), pageCount: 3, sizes: [] }
    const b: Source = { id: 'b', name: 'b.pdf', bytes: await makePdf(2, [842, 595]), pageCount: 2, sizes: [] }
    const sources = new Map([[a.id, a], [b.id, b]])
    const out = await PDFDocument.load(await buildPdf(sources, [ref('b', 1), ref('a', 2), ref('a', 0)]))
    expect(out.getPageCount()).toBe(3)
    expect(Math.round(out.getPage(0).getWidth())).toBe(842) // from b
    expect(Math.round(out.getPage(1).getWidth())).toBe(595) // from a
  })

  it('adds the user rotation to the page’s own rotation', async () => {
    const a: Source = { id: 'a', name: 'a.pdf', bytes: await makePdf(1, [595, 842], 90), pageCount: 1, sizes: [] }
    const out = await PDFDocument.load(await buildPdf(new Map([['a', a]]), [ref('a', 0, 270)]))
    expect(out.getPage(0).getRotation().angle).toBe(0)
    const out2 = await PDFDocument.load(await buildPdf(new Map([['a', a]]), [ref('a', 0, 180)]))
    expect(out2.getPage(0).getRotation().angle).toBe(270)
  })

  it('places stamps upright for every rotation', () => {
    const crop = { x: 10, y: 20, width: 600, height: 800 }
    const stamp = { u: 0.1, v: 0.2, w: 0.3, h: 0.05 }
    for (const r of [0, 90, 180, 270]) {
      const p = stampPlacement(r, crop, stamp)
      // Corners of the drawn image in user space (rotate ccw around the anchor).
      const rad = (p.rotate * Math.PI) / 180
      const ax = [Math.cos(rad), Math.sin(rad)]
      const ay = [-Math.sin(rad), Math.cos(rad)]
      const corner = (sx: number, sy: number) => [p.x + ax[0]! * sx + ay[0]! * sy, p.y + ax[1]! * sx + ay[1]! * sy]
      // Map a user-space point to displayed fractions (top-down) for rotation r (clockwise).
      const toDisplay = ([X, Y]: number[]) => {
        const x = (X! - crop.x) / crop.width
        const y = 1 - (Y! - crop.y) / crop.height
        return r === 0 ? [x, y] : r === 90 ? [1 - y, x] : r === 180 ? [1 - x, 1 - y] : [y, 1 - x]
      }
      const bl = toDisplay(corner(0, 0))
      const tr = toDisplay(corner(p.width, p.height))
      expect(bl[0]).toBeCloseTo(stamp.u, 6)
      expect(bl[1]).toBeCloseTo(stamp.v + stamp.h, 6)
      expect(tr[0]).toBeCloseTo(stamp.u + stamp.w, 6)
      expect(tr[1]).toBeCloseTo(stamp.v, 6)
    }
  })

  it('draws stamps into the output', async () => {
    const a: Source = { id: 'a', name: 'a.pdf', bytes: await makePdf(1), pageCount: 1, sizes: [] }
    const plain = await buildPdf(new Map([['a', a]]), [ref('a', 0)])
    const stamped = await buildPdf(new Map([['a', a]]), [{ ...ref('a', 0), stamps: [{ id: 's', png: PNG, u: 0.5, v: 0.8, w: 0.3, h: 0.1 }] }])
    expect(stamped.length).toBeGreaterThan(plain.length)
  })

  it('splits into one PDF per page inside a ZIP', async () => {
    const a: Source = { id: 'a', name: 'a.pdf', bytes: await makePdf(3), pageCount: 3, sizes: [] }
    const zip = await splitToZip(new Map([['a', a]]), [ref('a', 0), ref('a', 1), ref('a', 2)], 'contratto')
    expect([...zip.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04])
    const text = new TextDecoder('latin1').decode(zip)
    expect(text).toContain('contratto-1.pdf')
    expect(text).toContain('contratto-3.pdf')
  })

  it('wraps an image in an A4 page', async () => {
    const out = await PDFDocument.load(await imageToPdf(PNG, 'png', { width: 1600, height: 1200 }))
    expect(Math.round(out.getPage(0).getWidth())).toBe(842)
  })

  it('reports password-protected PDFs', async () => {
    // Minimal PDF whose trailer declares an /Encrypt dictionary.
    const enc = new TextEncoder().encode(
      '%PDF-1.4\n1 0 obj<</Type/Catalog/Pages 2 0 R>>endobj\n2 0 obj<</Type/Pages/Kids[]/Count 0>>endobj\n3 0 obj<</Filter/Standard/V 1/R 2/O(x)/U(x)/P -4>>endobj\ntrailer<</Root 1 0 R/Encrypt 3 0 R>>\n%%EOF',
    )
    await expect(inspectPdf(enc)).rejects.toBeInstanceOf(EncryptedPdfError)
  })

  it('keeps stamps on the same spot of the paper when rotating', () => {
    const s = { id: 's', png: PNG, u: 0.1, v: 0.8, w: 0.3, h: 0.05 } // bottom-left area, A4 portrait
    const [r] = rotateStamps([s], 90, 595, 842)
    // Bottom-left of a portrait page becomes top-left after a clockwise turn.
    expect(r!.u).toBeLessThan(0.25)
    expect(r!.v).toBeLessThan(0.4)
    // Same physical size: 0.3·595 pt wide before, w·842 pt after.
    expect(r!.w * 842).toBeCloseTo(0.3 * 595, 6)
    expect(r!.h * 595).toBeCloseTo(0.05 * 842, 6)
    // Four quarter turns bring it back.
    let x: Stamp[] = [s]
    let [W, H] = [595, 842]
    for (let i = 0; i < 4; i++) {
      x = rotateStamps(x, 90, W, H)
      ;[W, H] = [H, W]
    }
    expect(x[0]!.u).toBeCloseTo(s.u, 6)
    expect(x[0]!.v).toBeCloseTo(s.v, 6)
  })

  it('reads page sizes including their own rotation', async () => {
    expect(await inspectPdf(await makePdf(1, [595, 842], 90))).toEqual([[842, 595]])
  })

  it('makes safe file names', () => {
    expect(baseName('Contratto affitto (firmato).pdf')).toBe('Contratto affitto -firmato-')
    expect(baseName('.pdf')).toBe('documento')
  })
})
