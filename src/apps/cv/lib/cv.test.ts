import { describe, expect, it } from 'vitest'
import { documentXml, renderDocx } from '@root/docx'
import { layoutCv, layoutCvAts } from './layout'
import { cvToDocx } from './docx'
import { bullets, period, splitSkills } from './labels'
import { emptyCv, parseBackup, parseCv, BACKUP_FORMAT } from '../store'
import type { Cv } from '../types'

// 1×1 white JPEG
const JPEG =
  'data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA='

function sample(over: Partial<Cv> = {}): Cv {
  return {
    ...emptyCv('it'),
    name: 'Laura Fontana',
    headline: 'Impiegata di commercio',
    email: 'laura@example.ch',
    summary: 'Precisa e organizzata.',
    experience: [{ id: 'a', title: 'Contabile', org: 'Esempio SA', place: 'Lugano', from: '2021', to: '', text: '- Salari\n• Fatture QR' }],
    education: [{ id: 'b', title: 'AFC', org: 'Scuola', place: 'Bellinzona', from: '2015', to: '2018', text: '' }],
    skills: 'Excel, Abacus\nContabilità',
    languages: [{ id: 'c', name: 'Italiano', level: 'madrelingua' }],
    ...over,
  }
}

const texts = (cv: Cv) => layoutCv(cv).flatMap((p) => p.ops.flatMap((o) => (o.t === 'text' ? [o.s] : [])))

describe('root / cv', () => {
  it('formats periods, bullets and skills', () => {
    expect(period('2021', '', 'it')).toBe('2021 – oggi')
    expect(period('2021', '', 'de')).toBe('2021 – heute')
    expect(period('2015', '2018', 'en')).toBe('2015 – 2018')
    expect(period('', '', 'en')).toBe('')
    expect(bullets('- uno\n\n• due\n * tre')).toEqual(['uno', 'due', 'tre'])
    expect(splitSkills('a, b;c\nd')).toEqual(['a', 'b', 'c', 'd'])
  })

  it('lays out both templates with headings in the CV language', () => {
    for (const template of ['classic', 'sidebar'] as const) {
      const t = texts(sample({ template }))
      expect(t).toContain('Laura Fontana')
      expect(t).toContain('ESPERIENZA PROFESSIONALE')
      expect(t.some((s) => s.includes('2021 – oggi'))).toBe(true)
      expect(t).toContain('Fatture QR')
    }
    expect(texts(sample({ lang: 'de' }))).toContain('BERUFSERFAHRUNG')
    expect(layoutCv(sample({ template: 'sidebar' }))[0]!.ops[0]).toMatchObject({ t: 'rect', fill: 'band' })
  })

  it('adds a projects section with technologies and link', () => {
    const proj = [{ id: 'p', title: 'root/', org: 'React, TypeScript', place: 'github.com/root-local', from: '', to: '2026', text: 'Strumenti locali' }]
    for (const template of ['classic', 'sidebar'] as const) {
      const t = texts(sample({ template, projects: proj }))
      expect(t).toContain('PROGETTI')
      expect(t.some((s) => s.includes('React, TypeScript · github.com/root-local'))).toBe(true)
    }
    expect(texts(sample())).not.toContain('PROGETTI')
    expect(cvToDocx(sample({ projects: proj })).some((p) => p.runs.some((r) => r.text === 'PROGETTI'))).toBe(true)
  })

  it('makes a plain one-column version for job portals', () => {
    const cv = sample({ template: 'sidebar', photo: JPEG, phone: '+41 79 000 00 00' })
    const ops = layoutCvAts(cv).flatMap((p) => p.ops)
    expect(ops.some((o) => o.t === 'image' || o.t === 'rect')).toBe(false)
    expect(ops.some((o) => 'color' in o && o.color === 'accent')).toBe(false)
    const t = ops.flatMap((o) => (o.t === 'text' ? [o.s] : []))
    expect(t).toContain('+41 79 000 00 00')
    expect(t).toContain('Esempio SA, Lugano · 2021 – oggi')
    expect(t).toContain('Italiano: madrelingua')
    // Every text line starts at one of two x positions (margin or bullet indent): a single column.
    expect(new Set(ops.flatMap((o) => (o.t === 'text' ? [Math.round(o.x)] : []))).size).toBeLessThanOrEqual(2)
  })

  it('skips empty sections and keeps an empty CV on one page', () => {
    const pages = layoutCv(emptyCv('it'))
    expect(pages).toHaveLength(1)
    expect(texts(emptyCv('it'))).not.toContain('ESPERIENZA PROFESSIONALE')
  })

  it('flows long CVs onto more pages within the margins', () => {
    const many = Array.from({ length: 14 }, (_, i) => ({ id: String(i), title: `Ruolo ${i}`, org: 'Ditta', place: 'Lugano', from: '2000', to: '2001', text: 'Compito uno\nCompito due\nCompito tre' }))
    for (const template of ['classic', 'sidebar'] as const) {
      const pages = layoutCv(sample({ template, experience: many }))
      expect(pages.length).toBeGreaterThan(1)
      for (const p of pages) for (const o of p.ops) if (o.t === 'text') expect(o.y).toBeLessThanOrEqual(285)
      expect(texts(sample({ template, experience: many }))).toContain('Ruolo 13')
    }
  })

  it('puts the photo in PDF and Word', () => {
    const cv = sample({ photo: JPEG })
    expect(layoutCv(cv)[0]!.ops.some((o) => o.t === 'image')).toBe(true)
    const paras = cvToDocx(cv)
    expect(paras[0]!.image?.type).toBe('jpeg')
    const xml = documentXml(paras)
    expect(xml).toContain('r:embed="rIdImg1"')
    const zip = new TextDecoder('latin1').decode(renderDocx(paras))
    expect(zip).toContain('word/media/image1.jpeg')
    expect(zip).toContain('Target="media/image1.jpeg"')
  })

  it('validates stored data and backups', () => {
    expect(parseCv({ name: 'x'.repeat(500), photo: 'javascript:alert(1)', template: 'nope' })).toMatchObject({ template: 'classic', photo: '' })
    expect(parseCv({ name: 'x'.repeat(500) })!.name).toHaveLength(100)
    expect(parseBackup({ format: 'other', cv: {} })).toBeNull()
    expect(parseBackup({ format: BACKUP_FORMAT, cv: sample() })!.name).toBe('Laura Fontana')
  })
})
