import type { Op, Page } from '@root/a4/draw'
import type { DocxParagraph } from '@root/docx'
import { fitText, PT_TO_MM, toPdfText, wrapText } from '@root/a4/fonts'
import { LETTER_DEFAULTS } from '../templates'
import type { Letter, LetterLang, Person } from '../types'

/**
 * Swiss business letter on A4 (SN 010130 style):
 * sender top-left, recipient in the right window (C5/C6 envelope),
 * place and date, bold subject, body, closing and signature.
 */

const L = 20
const R = 190
const BOTTOM = 277
const BODY_PT = 10.5
const LH = BODY_PT * PT_TO_MM * 1.4

const LOCALES: Record<LetterLang, string> = { it: 'it-CH', de: 'de-CH', fr: 'fr-CH', en: 'en-GB' }

/** "9 dicembre 2026", "9. Dezember 2026", "9 décembre 2026", "9 December 2026" */
export function longDate(iso: string, lang: LetterLang): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  return new Intl.DateTimeFormat(LOCALES[lang], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(d)
}

export function personLines(p: Person): string[] {
  const street = [p.street.trim(), p.buildingNumber.trim()].filter(Boolean).join(' ')
  const country = p.country.trim().toUpperCase()
  const town = [p.postalCode.trim(), p.town.trim()].filter(Boolean).join(' ')
  const townLine = country && country !== 'CH' && country !== 'LI' ? `${country}-${town}` : town
  return [p.name.trim(), p.line2.trim(), street, townLine].filter(Boolean)
}

export function layoutLetter(letter: Letter, sender: Person): Page[] {
  const d = LETTER_DEFAULTS[letter.lang]
  const pages: Page[] = []
  let ops: Op[] = []
  let y = 0

  const newPage = () => {
    ops = []
    pages.push({ ops })
  }
  const text = (x: number, yy: number, s: string, size: number, extra: Partial<Extract<Op, { t: 'text' }>> = {}) =>
    ops.push({ t: 'text', x, y: yy, s: toPdfText(s), size, ...extra })
  const ensure = (h: number) => {
    if (y + h <= BOTTOM) return
    newPage()
    y = 25
  }
  const paragraph = (s: string, size = BODY_PT, bold = false) => {
    for (const line of wrapText(s, size, R - L, bold)) {
      ensure(LH)
      text(L, y, line, size, { bold })
      y += LH
    }
  }

  newPage()
  // Sender
  ops.push({ t: 'rect', x: L, y: 14, w: 12, h: 1.4, fill: 'accent' })
  const senderLines = personLines(sender)
  senderLines.forEach((line, i) => text(L, 24 + i * 4.2, line, i === 0 ? 10.5 : 9, { bold: i === 0 }))

  // Recipient (window)
  let ry = 50
  if (letter.registered) text(118, 44, d.registered, 8, { bold: true })
  personLines(letter.recipient).forEach((line) => {
    text(118, ry, fitText(line, 10.5, 72), 10.5)
    ry += 4.8
  })

  // Place and date
  const placeDate = [letter.place.trim(), longDate(letter.date, letter.lang)].filter(Boolean).join(', ')
  text(L, 92, placeDate, BODY_PT)

  // Subject
  y = 104
  if (letter.subject.trim()) {
    for (const line of wrapText(letter.subject, 11.5, R - L, true)) {
      text(L, y, line, 11.5, { bold: true })
      y += 11.5 * PT_TO_MM * 1.35
    }
    y += 5
  }

  // Salutation + body
  if (letter.salutation.trim()) {
    paragraph(letter.salutation)
    y += LH * 0.6
  }
  paragraph(letter.body)

  // Closing + signature space
  y += LH
  if (letter.closing.trim()) paragraph(letter.closing)
  ensure(22)
  y += 18
  if (letter.signature.trim()) paragraph(letter.signature)

  // Enclosures
  if (letter.enclosures.trim()) {
    y += LH
    ensure(LH * 2)
    text(L, y, `${d.enclosures}:`, 9, { bold: true })
    y += LH
    for (const line of wrapText(letter.enclosures, 9, R - L)) {
      ensure(LH)
      text(L, y, line, 9)
      y += LH
    }
  }

  if (pages.length > 1) {
    pages.forEach((p, i) =>
      p.ops.push({ t: 'text', x: R, y: 289, s: `${i + 1} / ${pages.length}`, size: 7, align: 'right', color: 'muted' }),
    )
  }
  return pages
}

/** Same letter as Word paragraphs (editable in Word / LibreOffice / Pages). */
export function letterToDocx(letter: Letter, sender: Person): DocxParagraph[] {
  const d = LETTER_DEFAULTS[letter.lang]
  const P: DocxParagraph[] = []
  /** Body: one Word paragraph per blank-line-separated block; single newlines stay as line breaks. */
  const blocks = (s: string, beforePt: number) =>
    s
      .split(/\n{2,}/)
      .map((b) => b.trim())
      .filter(Boolean)
      .forEach((b) => P.push({ runs: [{ text: b }], beforePt }))

  personLines(sender).forEach((line, i) => P.push({ runs: [{ text: line, bold: i === 0, size: i === 0 ? 10.5 : 9 }] }))

  const recipient = personLines(letter.recipient)
  if (letter.registered) P.push({ runs: [{ text: d.registered, bold: true, size: 8 }], indentMm: R_INDENT, beforePt: 40 })
  recipient.forEach((line, i) =>
    P.push({ runs: [{ text: line }], indentMm: R_INDENT, beforePt: i === 0 ? (letter.registered ? 6 : 50) : 0 }),
  )

  const placeDate = [letter.place.trim(), longDate(letter.date, letter.lang)].filter(Boolean).join(', ')
  P.push({ runs: [{ text: placeDate }], beforePt: 48 })
  if (letter.subject.trim()) P.push({ runs: [{ text: letter.subject.trim(), bold: true, size: 11.5 }], beforePt: 30 })
  if (letter.salutation.trim()) P.push({ runs: [{ text: letter.salutation.trim() }], beforePt: 18 })
  blocks(letter.body, 10)
  if (letter.closing.trim()) P.push({ runs: [{ text: letter.closing.trim() }], beforePt: 16 })
  if (letter.signature.trim()) P.push({ runs: [{ text: letter.signature.trim() }], beforePt: 48 })
  if (letter.enclosures.trim()) {
    P.push({ runs: [{ text: `${d.enclosures}:`, bold: true, size: 9 }], beforePt: 18 })
    P.push({ runs: [{ text: letter.enclosures.trim(), size: 9 }] })
  }
  return P
}

const R_INDENT = 118 - L
