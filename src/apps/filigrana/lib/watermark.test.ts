import { describe, expect, it } from 'vitest'
import { boxFrom, cleanPurpose, fontPx, isUsableBox, MARK_ANGLE, swissDate, tilePositions } from './watermark'

describe('filigrana geometry', () => {
  it('normalises and clamps dragged boxes', () => {
    expect(boxFrom({ x: 0.8, y: 0.6 }, { x: 0.2, y: 1.4 })).toEqual({ x: 0.2, y: 0.6, w: 0.6000000000000001, h: 0.4 })
    expect(isUsableBox(boxFrom({ x: 0.5, y: 0.5 }, { x: 0.501, y: 0.7 }))).toBe(false)
    expect(isUsableBox(boxFrom({ x: 0.1, y: 0.1 }, { x: 0.3, y: 0.2 }))).toBe(true)
  })

  it('covers every part of the image with text', () => {
    const w = 1600
    const h = 1000
    const font = fontPx(w, h, 'm')
    const textW = font * 18
    const tiles = tilePositions(w, h, textW, font)
    const a = (MARK_ANGLE * Math.PI) / 180
    // Sample points across the image, rotate them into the text frame and check a line is near.
    for (let py = 0; py <= h; py += 50)
      for (let px = 0; px <= w; px += 50) {
        const dx = px - w / 2
        const dy = py - h / 2
        const rx = dx * Math.cos(-a) - dy * Math.sin(-a)
        const ry = dx * Math.sin(-a) + dy * Math.cos(-a)
        const near = tiles.some((t) => Math.abs(t.y - ry) <= font * 1.7 && rx >= t.x - font * 1.3 && rx <= t.x + textW + font * 1.3)
        expect(near, `point ${px},${py}`).toBe(true)
      }
  })

  it('formats dates and purposes', () => {
    expect(swissDate(new Date(2026, 11, 9))).toBe('09.12.2026')
    expect(cleanPurpose('  Immobiliare\n  Rossi  ')).toBe('Immobiliare Rossi')
    expect(cleanPurpose('x'.repeat(200))).toHaveLength(80)
  })
})
