import { describe, expect, it } from 'vitest'
import { applyH, blackWhite, enhance, createImg, detectDocument, homography, processPage, warp, type Img, type Quad } from './image'
import { scansToPdf } from './export'
import { PDFDocument } from 'pdf-lib'

/** Dark background with a light, slightly rotated sheet (corners given in px). */
function photo(w: number, h: number, sheet: [number, number][]): Img {
  const img = createImg(w, h)
  const inside = (x: number, y: number) => {
    let ok = true
    for (let i = 0; i < 4; i++) {
      const [x1, y1] = sheet[i]!
      const [x2, y2] = sheet[(i + 1) % 4]!
      if ((x2 - x1) * (y - y1) - (y2 - y1) * (x - x1) < 0) ok = false
    }
    return ok
  }
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = (y * w + x) * 4
      const v = inside(x, y) ? 235 : 60
      img.data[i] = v
      img.data[i + 1] = v
      img.data[i + 2] = v - 10
      img.data[i + 3] = 255
    }
  return img
}

describe('scanner image processing', () => {
  it('homography maps the four points exactly', () => {
    const from: [number, number][] = [[0, 0], [100, 0], [100, 140], [0, 140]]
    const to: [number, number][] = [[12, 20], [180, 8], [196, 260], [4, 240]]
    const H = homography(from, to)
    from.forEach((p, i) => {
      const [u, v] = applyH(H, p[0], p[1])
      expect(u).toBeCloseTo(to[i]![0], 6)
      expect(v).toBeCloseTo(to[i]![1], 6)
    })
  })

  it('finds a sheet of paper on a dark table', () => {
    const sheet: [number, number][] = [[80, 50], [330, 70], [310, 420], [60, 400]]
    const q = detectDocument(photo(400, 480, sheet))
    expect(q).not.toBeNull()
    q!.forEach(([x, y], i) => {
      expect(Math.abs(x * 400 - sheet[i]![0])).toBeLessThan(12)
      expect(Math.abs(y * 480 - sheet[i]![1])).toBeLessThan(12)
    })
  })

  it('returns null when there is no page', () => {
    const flat = createImg(200, 200)
    flat.data.fill(128)
    expect(detectDocument(flat)).toBeNull()
  })

  it('straightens the sheet: the result is all paper, no background', () => {
    const sheet: [number, number][] = [[80, 50], [330, 70], [310, 420], [60, 400]]
    const img = photo(400, 480, sheet)
    const q = sheet.map(([x, y]) => [x / 399, y / 479]) as Quad
    const out = warp(img, q, 200, 280)
    let dark = 0
    for (let i = 0; i < out.data.length; i += 4) if (out.data[i]! < 150) dark++
    expect(dark / (200 * 280)).toBeLessThan(0.02)
  })

  it('black & white keeps text dark and paper white under uneven light', () => {
    const img = createImg(120, 60)
    for (let y = 0; y < 60; y++)
      for (let x = 0; x < 120; x++) {
        const light = 120 + x // shadow on the left
        const ink = x % 30 < 3 // vertical strokes
        const v = ink ? light - 90 : light
        const i = (y * 120 + x) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = 255
      }
    const bw = blackWhite(img)
    const at = (x: number) => bw.data[(30 * 120 + x) * 4]!
    expect(at(1)).toBe(0) // stroke in the shadow
    expect(at(15)).toBe(255) // paper in the shadow
    expect(at(91)).toBe(0) // stroke in the light
    expect(at(105)).toBe(255)
  })

  it('enhanced: shadowed paper becomes white, ink stays dark', () => {
    const img = createImg(200, 100)
    for (let y = 0; y < 100; y++)
      for (let x = 0; x < 200; x++) {
        const paper = 130 + Math.round((x / 199) * 110) // 130 (shadow) → 240 (light)
        const ink = y > 45 && y < 55 && x % 20 < 4
        const v = ink ? Math.round(paper * 0.25) : paper
        const i = (y * 200 + x) * 4
        img.data[i] = img.data[i + 1] = img.data[i + 2] = v
        img.data[i + 3] = 255
      }
    const out = enhance(img)
    const px = (x: number, y: number) => out.data[(y * 200 + x) * 4]!
    expect(px(10, 20)).toBeGreaterThan(235) // paper in the shadow
    expect(px(190, 20)).toBeGreaterThan(235) // paper in the light
    expect(px(1, 50)).toBeLessThan(90) // ink in the shadow
    expect(px(181, 50)).toBeLessThan(90) // ink in the light
  })

  it('rotates by quarter turns', () => {
    const img = photo(60, 40, [[0, 0], [59, 0], [59, 39], [0, 39]])
    const out = processPage(img, [[0, 0], [1, 0], [1, 1], [0, 1]], 90, 'color')
    expect(out.width).toBeLessThan(out.height)
  })

  it('builds an A4 PDF with one page per scan', async () => {
    // Smallest valid JPEG (1×1 px).
    const jpeg = Uint8Array.from(atob(
      '/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wAALCAABAAEBAREA/8QAFAABAAAAAAAAAAAAAAAAAAAAA//EABQQAQAAAAAAAAAAAAAAAAAAAAD/2gAIAQEAAD8AN//Z'), (c) => c.charCodeAt(0))
    const bytes = await scansToPdf([{ jpeg, width: 1000, height: 1400 }, { jpeg, width: 1400, height: 1000 }], 'a4')
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(2)
    expect(Math.round(doc.getPage(0).getWidth())).toBe(595)
    expect(Math.round(doc.getPage(1).getWidth())).toBe(842)
  })
})
