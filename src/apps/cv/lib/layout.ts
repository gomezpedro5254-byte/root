import type { Color, Op, Page } from '@root/a4/draw'
import { A4 } from '@root/a4/draw'
import { PT_TO_MM, toPdfText, wrapText } from '@root/a4/fonts'
import type { Cv, CvEntry } from '../types'
import { bullets, contactLines, CV_LABELS, period, personalLines, splitSkills } from './labels'

/**
 * Lays a CV out on A4 pages as a drawing list (same engine as qr-bill and
 * lettere-ch): the preview, the print and the PDF are the same ops.
 */

const TOP = 18
const BOTTOM = 281
const L = 18
const R = 192
const SIDEBAR_W = 68
const PHOTO_RATIO = 1.25 // 4:5 portrait

const lh = (pt: number) => pt * PT_TO_MM * 1.38
const ascent = (pt: number) => pt * PT_TO_MM * 0.78

type TextOpts = { bold?: boolean; color?: Color }

/** Shared page list. Columns create pages on demand, so two columns can overflow independently. */
class Doc {
  pages: Page[] = []
  constructor(private readonly decorate: (p: Page) => void) {}
  page(i: number): Page {
    while (this.pages.length <= i) {
      const p: Page = { ops: [] }
      this.decorate(p)
      this.pages.push(p)
    }
    return this.pages[i]!
  }
}

/** One column of text that flows from page to page. `y` is the top of the next line. */
class Flow {
  pageIndex = 0
  constructor(
    readonly doc: Doc,
    readonly x: number,
    readonly w: number,
    public y = TOP,
  ) {}

  get ops(): Op[] {
    return this.doc.page(this.pageIndex).ops
  }
  ensure(h: number) {
    if (this.y + h <= BOTTOM) return
    this.pageIndex++
    this.y = TOP
  }
  gap(mm: number) {
    this.y += mm
  }
  /** Writes one already-fitting line at the current y. */
  line(x: number, s: string, size: number, o: TextOpts = {}) {
    this.ops.push({ t: 'text', x, y: this.y + ascent(size), s: toPdfText(s), size, bold: o.bold, color: o.color })
  }
  /** Wrapped paragraph; `indent` shifts every line, `bullet` hangs a dot before the first. */
  para(text: string, size: number, o: TextOpts & { indent?: number; bullet?: boolean; width?: number } = {}) {
    const indent = o.indent ?? 0
    const hang = o.bullet ? 3.2 : 0
    const width = (o.width ?? this.w) - indent - hang
    wrapText(text, size, width, o.bold).forEach((s, i) => {
      this.ensure(lh(size))
      if (o.bullet && i === 0) this.line(this.x + indent, '•', size, { color: o.color })
      this.line(this.x + indent + hang, s, size, o)
      this.y += lh(size)
    })
  }
}

function heading(f: Flow, label: string, accent: boolean, lang: Cv['lang'], size = 9.5) {
  f.ensure(lh(size) + 14) // keep the heading with at least two lines of content
  f.gap(f.y === TOP ? 0 : 5)
  const color: Color = accent ? 'accent' : 'ink'
  f.line(f.x, label.toLocaleUpperCase(lang), size, { bold: true, color })
  f.y += lh(size) + 0.4
  f.ops.push({ t: 'line', x1: f.x, y1: f.y, x2: f.x + f.w, y2: f.y, w: 0.3, color })
  f.gap(2.6)
}

const isEmptyEntry = (e: CvEntry) => !e.title.trim() && !e.org.trim() && !e.text.trim() && !e.from.trim() && !e.to.trim()

function entry(f: Flow, e: CvEntry, cv: Cv, dateColumn: boolean, sep: string) {
  const when = period(e.from, e.to, cv.lang)
  const where = [e.org.trim(), e.place.trim()].filter(Boolean).join(sep)
  f.ensure(lh(10.5) + lh(10))
  if (dateColumn) {
    const DATE_W = 34
    const startPage = f.pageIndex
    const top = f.y
    // Dates on the left, at the title's baseline.
    const dateLines = wrapText(when, 9, DATE_W - 2)
    dateLines.forEach((s, i) => f.ops.push({ t: 'text', x: f.x, y: top + ascent(10.5) + i * lh(9), s, size: 9, color: 'muted' }))
    const main = new Flow(f.doc, f.x + DATE_W + 2, f.w - DATE_W - 2, f.y)
    main.pageIndex = f.pageIndex
    if (e.title.trim()) main.para(e.title, 10.5, { bold: true })
    if (where) main.para(where, 10, { color: 'muted' })
    if (bullets(e.text).length) main.gap(0.8)
    for (const b of bullets(e.text)) main.para(b, 9.5, { bullet: true })
    f.pageIndex = main.pageIndex
    f.y = main.pageIndex === startPage ? Math.max(main.y, top + dateLines.length * lh(9)) : main.y
  } else {
    if (e.title.trim()) f.para(e.title, 10.5, { bold: true })
    const meta = [where, when].filter(Boolean).join(' · ')
    if (meta) f.para(meta, 9.5, { color: 'muted' })
    if (bullets(e.text).length) f.gap(0.8)
    for (const b of bullets(e.text)) f.para(b, 9.5, { bullet: true })
  }
  f.gap(3.2)
}

function entries(f: Flow, label: string, list: CvEntry[], cv: Cv, dateColumn: boolean, sep = ', ') {
  const items = list.filter((e) => !isEmptyEntry(e))
  if (items.length === 0) return
  heading(f, label, cv.accent, cv.lang)
  for (const e of items) entry(f, e, cv, dateColumn, sep)
  f.gap(-3.2)
}

function nameBlock(f: Flow, cv: Cv, width: number) {
  if (cv.name.trim()) {
    for (const s of wrapText(cv.name, 22, width, true)) {
      f.line(f.x, s, 22, { bold: true })
      f.y += lh(22) * 0.95
    }
  }
  if (cv.headline.trim()) {
    f.gap(0.5)
    f.para(cv.headline, 11.5, { color: cv.accent ? 'accent' : 'muted', width })
  }
}

/** `ats`: plain version for job portals that read CVs automatically (one column, no photo, no colour). */
function classic(cv: Cv, ats = false): Page[] {
  const t = CV_LABELS[cv.lang]
  const doc = new Doc(() => {})
  const f = new Flow(doc, L, R - L)
  const photoW = 30
  const textW = cv.photo ? R - L - photoW - 6 : R - L
  if (cv.photo) f.ops.push({ t: 'image', x: R - photoW, y: TOP, w: photoW, h: photoW * PHOTO_RATIO, src: cv.photo })
  nameBlock(f, cv, textW)
  const contact = contactLines(cv)
  const personal = personalLines(cv.personal)
  if (ats) {
    // One item per line: parsers find e-mail and phone reliably.
    f.gap(1.5)
    for (const c of [...contact, ...personal]) f.para(c, 10)
  } else {
    if (contact.length) {
      f.gap(1.5)
      f.para(contact.join('  ·  '), 9, { width: textW })
    }
    if (personal.length) f.para(personal.join('  ·  '), 9, { color: 'muted', width: textW })
  }
  if (cv.photo) f.y = Math.max(f.y, TOP + photoW * PHOTO_RATIO)
  f.gap(4)

  if (cv.summary.trim()) {
    heading(f, t.profile, cv.accent, cv.lang)
    f.para(cv.summary, 10)
  }
  entries(f, t.experience, cv.experience, cv, !ats)
  entries(f, t.projects, cv.projects, cv, !ats, '  ·  ')
  entries(f, t.education, cv.education, cv, !ats)
  const skills = splitSkills(cv.skills)
  if (skills.length) {
    heading(f, t.skills, cv.accent, cv.lang)
    f.para(skills.join(ats ? ', ' : '  ·  '), 10)
  }
  const langs = cv.languages.filter((l) => l.name.trim())
  if (langs.length) {
    heading(f, t.languages, cv.accent, cv.lang)
    if (ats) for (const l of langs) f.para([l.name.trim(), l.level.trim()].filter(Boolean).join(': '), 10)
    else for (const l of langs) {
      f.ensure(lh(10))
      f.line(f.x, l.name, 10, { bold: true })
      if (l.level.trim()) {
        const levelLines = wrapText(l.level, 10, f.w - 36)
        levelLines.forEach((s, i) => f.ops.push({ t: 'text', x: f.x + 36, y: f.y + ascent(10) + i * lh(10), s, size: 10 }))
        f.y += lh(10) * Math.max(1, levelLines.length)
      } else f.y += lh(10)
    }
  }
  if (cv.extra.trim()) {
    heading(f, t.extra, cv.accent, cv.lang)
    for (const p of cv.extra.split('\n')) p.trim() ? f.para(p, 10) : f.gap(lh(10) / 2)
  }
  return doc.pages.length ? doc.pages : [doc.page(0)]
}

function sidebar(cv: Cv): Page[] {
  const t = CV_LABELS[cv.lang]
  const doc = new Doc((p) => p.ops.push({ t: 'rect', x: 0, y: 0, w: SIDEBAR_W, h: A4.h, fill: 'band' }))
  const side = new Flow(doc, 12, SIDEBAR_W - 22)
  const main = new Flow(doc, SIDEBAR_W + 10, R - SIDEBAR_W - 10)

  if (cv.photo) {
    const w = side.w
    side.ops.push({ t: 'image', x: side.x, y: TOP, w, h: w * PHOTO_RATIO, src: cv.photo })
    side.gap(w * PHOTO_RATIO + 2)
  }
  const contact = contactLines(cv)
  if (contact.length) {
    heading(side, t.contact, cv.accent, cv.lang, 8.5)
    for (const c of contact) side.para(c, 8.5)
  }
  const personal = personalLines(cv.personal)
  if (personal.length) {
    side.gap(contact.length ? 2 : 0)
    if (!contact.length) heading(side, t.contact, cv.accent, cv.lang, 8.5)
    for (const p of personal) side.para(p, 8.5, { color: 'muted' })
  }
  const skills = splitSkills(cv.skills)
  if (skills.length) {
    heading(side, t.skills, cv.accent, cv.lang, 8.5)
    for (const s of skills) side.para(s, 8.5, { bullet: true })
  }
  const langs = cv.languages.filter((l) => l.name.trim())
  if (langs.length) {
    heading(side, t.languages, cv.accent, cv.lang, 8.5)
    for (const l of langs) {
      side.para(l.name, 8.5, { bold: true })
      if (l.level.trim()) side.para(l.level, 8.5, { color: 'muted' })
      side.gap(0.8)
    }
  }

  nameBlock(main, cv, main.w)
  main.gap(4)
  if (cv.summary.trim()) {
    heading(main, t.profile, cv.accent, cv.lang)
    main.para(cv.summary, 10)
  }
  entries(main, t.experience, cv.experience, cv, false)
  entries(main, t.projects, cv.projects, cv, false, '  ·  ')
  entries(main, t.education, cv.education, cv, false)
  if (cv.extra.trim()) {
    heading(main, t.extra, cv.accent, cv.lang)
    for (const p of cv.extra.split('\n')) p.trim() ? main.para(p, 10) : main.gap(lh(10) / 2)
  }
  return doc.pages.length ? doc.pages : [doc.page(0)]
}

export function layoutCvAts(cv: Cv): Page[] {
  return classic({ ...cv, photo: '', accent: false }, true)
}

export function layoutCv(cv: Cv): Page[] {
  return cv.template === 'sidebar' ? sidebar(cv) : classic(cv)
}
