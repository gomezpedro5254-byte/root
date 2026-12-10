import type { DocxParagraph } from '@root/docx'
import { dataUrlBytes } from '@root/a4/dataUrl'
import type { Cv, CvEntry } from '../types'
import { bullets, contactLines, CV_LABELS, period, personalLines, splitSkills } from './labels'

/**
 * Word version of the CV: one column, real paragraphs, easy to edit.
 * (The sidebar look exists only in the PDF; Word gets the same content.)
 */
export function cvToDocx(cv: Cv): DocxParagraph[] {
  const t = CV_LABELS[cv.lang]
  const accent = cv.accent ? 'D52B1E' : undefined
  const out: DocxParagraph[] = []
  const heading = (label: string) =>
    out.push({ runs: [{ text: label.toLocaleUpperCase(cv.lang), bold: true, size: 10, color: accent }], beforePt: 14, afterPt: 5, rule: true })

  const photo = cv.photo ? dataUrlBytes(cv.photo) : null
  if (photo) out.push({ runs: [], image: { data: photo.bytes, type: photo.type, widthMm: 30, heightMm: 37.5 }, afterPt: 6 })
  if (cv.name.trim()) out.push({ runs: [{ text: cv.name.trim(), bold: true, size: 22 }] })
  if (cv.headline.trim()) out.push({ runs: [{ text: cv.headline.trim(), size: 12, color: accent ?? '6B6B6B' }], afterPt: 4 })
  const contact = contactLines(cv)
  if (contact.length) out.push({ runs: [{ text: contact.join('  ·  '), size: 9 }] })
  const personal = personalLines(cv.personal)
  if (personal.length) out.push({ runs: [{ text: personal.join('  ·  '), size: 9, color: '6B6B6B' }] })

  if (cv.summary.trim()) {
    heading(t.profile)
    out.push({ runs: [{ text: cv.summary.trim() }] })
  }
  const section = (label: string, list: CvEntry[], sep = ', ') => {
    const items = list.filter((e) => e.title.trim() || e.org.trim() || e.text.trim())
    if (!items.length) return
    heading(label)
    items.forEach((e, i) => {
      const where = [e.org.trim(), e.place.trim()].filter(Boolean).join(sep)
      out.push({ runs: [{ text: e.title.trim(), bold: true }], beforePt: i ? 8 : 0 })
      const meta = [where, period(e.from, e.to, cv.lang)].filter(Boolean).join('  ·  ')
      if (meta) out.push({ runs: [{ text: meta, size: 9.5, color: '6B6B6B' }] })
      for (const b of bullets(e.text)) out.push({ runs: [{ text: `•  ${b}`, size: 10 }], indentMm: 4, beforePt: 1 })
    })
  }
  section(t.experience, cv.experience)
  section(t.projects, cv.projects, '  ·  ')
  section(t.education, cv.education)
  const skills = splitSkills(cv.skills)
  if (skills.length) {
    heading(t.skills)
    out.push({ runs: [{ text: skills.join('  ·  ') }] })
  }
  const langs = cv.languages.filter((l) => l.name.trim())
  if (langs.length) {
    heading(t.languages)
    for (const l of langs) out.push({ runs: [{ text: l.name.trim(), bold: true }, { text: l.level.trim() ? `  —  ${l.level.trim()}` : '' }] })
  }
  if (cv.extra.trim()) {
    heading(t.extra)
    for (const p of cv.extra.split('\n')) out.push({ runs: [{ text: p.trim() }] })
  }
  return out
}
