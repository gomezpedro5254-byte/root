import { DOC_TEXT } from '../docText'
import type { BillDocument, Issuer } from '../types'
import { toQrBillData } from './bill'
import { A4, type Op, type Page } from '@root/a4/draw'
import { fitText, toPdfText, wrapText } from '@root/a4/fonts'
import { addDays, formatDate, formatMoney, formatQuantity, formatRate } from './format'
import { addressToLines, layoutSlip, SLIP_HEIGHT } from './slip'
import { computeTotals, lineTotal } from './totals'

/**
 * Lays out a complete document (quote or invoice) as A4 pages.
 * Swiss International Style: strict left axis at 20 mm, address window
 * at 118 mm (C5/C6 right window envelope), one red accent rule.
 */

const L = 20
const R = 190
const BODY_BOTTOM = 277
const SLIP_TOP = A4.h - SLIP_HEIGHT
const ROW_SIZE = 9
const LH = ROW_SIZE * (25.4 / 72) * 1.25

interface Columns {
  descWidth: number
  qty: number
  unit: number
  vat: number | null
  amount: number
}

function columns(vatEnabled: boolean): Columns {
  return vatEnabled
    ? { descWidth: 86, qty: 122, unit: 147, vat: 164, amount: R }
    : { descWidth: 100, qty: 136, unit: 162, vat: null, amount: R }
}

export function layoutDocument(doc: BillDocument, issuer: Issuer): Page[] {
  const t = DOC_TEXT[doc.lang]
  const cur = issuer.currency
  const totals = computeTotals(doc, cur)
  const cols = columns(doc.vatEnabled)
  const pages: Page[] = []
  let ops: Op[] = []
  let y = 0

  const newPage = () => {
    ops = []
    pages.push({ ops })
  }
  const text = (x: number, yy: number, s: string, size: number, extra: Partial<Extract<Op, { t: 'text' }>> = {}) =>
    ops.push({ t: 'text', x, y: yy, s: toPdfText(s), size, ...extra })
  const rule = (yy: number, w = 0.15, color: 'ink' | 'line' = 'line', x1 = L, x2 = R) =>
    ops.push({ t: 'line', x1, y1: yy, x2, y2: yy, w, color })

  const tableHeader = () => {
    const hy = y + 3
    text(L, hy, t.description, 7.5, { bold: true })
    text(cols.qty, hy, t.qty, 7.5, { bold: true, align: 'right' })
    text(cols.unit, hy, t.unitPrice, 7.5, { bold: true, align: 'right' })
    if (cols.vat !== null) text(cols.vat, hy, t.vat, 7.5, { bold: true, align: 'right' })
    text(cols.amount, hy, `${t.amount} ${cur}`, 7.5, { bold: true, align: 'right' })
    rule(hy + 2, 0.3, 'ink')
    y = hy + 2
  }

  const ensure = (height: number, withTableHeader: boolean) => {
    if (y + height <= BODY_BOTTOM) return
    text(L, BODY_BOTTOM + 6, t.continued, 7, { color: 'muted' })
    newPage()
    y = 22
    if (withTableHeader) tableHeader()
  }

  // ------------------------------------------------------------ Page 1 header
  newPage()
  ops.push({ t: 'rect', x: L, y: 14, w: 12, h: 1.4, fill: 'accent' })
  text(L, 24, issuer.name, 10.5, { bold: true })
  let hy = 24
  for (const line of addressToLines({ ...issuer, name: '' })) {
    hy += 4.2
    text(L, hy, line, 9)
  }
  const contact = [issuer.email, issuer.phone].map((s) => s.trim()).filter(Boolean).join('  ·  ')
  if (contact) {
    hy += 4.2
    text(L, hy, contact, 8, { color: 'muted' })
  }
  if (issuer.vatNumber.trim()) {
    hy += 3.8
    text(L, hy, `${t.vatNumber} ${issuer.vatNumber.trim()}`, 8, { color: 'muted' })
  }

  // Recipient in the envelope window.
  let cy = 46
  addressToLines(doc.customer).forEach((line, i) => {
    text(118, cy, fitText(line, 10, 72, i === 0), 10, { bold: i === 0 })
    cy += 4.6
  })

  // Title + meta row.
  text(L, 84, doc.kind === 'invoice' ? t.invoice : t.quote, 22, { bold: true })
  const noDue = doc.kind === 'invoice' && doc.noDueDate
  const meta: Array<[string, string]> = [
    [t.number, doc.number],
    [t.date, formatDate(doc.date)],
  ]
  if (!noDue) meta.push([doc.kind === 'invoice' ? t.due : t.validUntil, formatDate(addDays(doc.date, doc.termDays))])
  if (doc.customerRef.trim()) meta.push([t.customerRef, doc.customerRef])
  meta.forEach(([label, value], i) => {
    const x = L + i * 42
    text(x, 92, label.toUpperCase(), 6.5, { color: 'muted', bold: true })
    text(x, 97, fitText(value, 9.5, 40), 9.5)
  })

  // ------------------------------------------------------------ Items table
  y = 104
  tableHeader()
  for (const item of doc.items) {
    const lines = wrapText(item.description || '—', ROW_SIZE, cols.descWidth)
    const h = 1.8 + lines.length * LH + 1.0
    ensure(h, true)
    const baseline = y + 1.8 + ROW_SIZE * (25.4 / 72)
    lines.forEach((line, i) => text(L, baseline + i * LH, line, ROW_SIZE))
    text(cols.qty, baseline, formatQuantity(item.quantity), ROW_SIZE, { align: 'right' })
    text(cols.unit, baseline, formatMoney(item.unitPrice), ROW_SIZE, { align: 'right' })
    if (cols.vat !== null) text(cols.vat, baseline, formatRate(item.vatRate), ROW_SIZE, { align: 'right', color: 'muted' })
    text(cols.amount, baseline, formatMoney(lineTotal(item.quantity, item.unitPrice)), ROW_SIZE, { align: 'right' })
    y += h
    rule(y)
  }

  // ------------------------------------------------------------ Totals
  const totalRows: Array<[string, string]> = [[t.subtotal, formatMoney(totals.net)]]
  for (const v of totals.vatLines) totalRows.push([t.vatOn(formatRate(v.rate), formatMoney(v.base)), formatMoney(v.vat)])
  if (totals.rounding !== 0) totalRows.push([t.rounding, formatMoney(totals.rounding)])
  ensure(totalRows.length * 5 + 14, false)
  y += 6
  const TX = 112
  for (const [label, value] of totalRows) {
    text(TX, y, label, 8.5, { color: 'muted' })
    text(R, y, value, 8.5, { align: 'right' })
    y += 4.8
  }
  rule(y - 2.2, 0.4, 'ink', TX, R)
  y += 3.4
  text(TX, y, `${t.total} ${cur}`, 11, { bold: true })
  text(R, y, formatMoney(totals.total), 11, { bold: true, align: 'right' })
  y += 8

  // ------------------------------------------------------------ Notes / conditions
  const paragraphs: Array<[string | null, string]> = []
  if (!noDue) paragraphs.push([null, doc.kind === 'invoice' ? t.paymentTerms(doc.termDays) : t.quoteValidity(doc.termDays)])
  if (doc.conditions.trim()) paragraphs.push([t.conditions, doc.conditions])
  if (doc.notes.trim()) paragraphs.push([t.notes, doc.notes])
  for (const [heading, body] of paragraphs) {
    if (heading) {
      ensure(10, false)
      text(L, y, heading.toUpperCase(), 6.5, { bold: true, color: 'muted' })
      y += 4.2
    }
    for (const line of wrapText(body, 9, R - L)) {
      ensure(LH, false)
      text(L, y, line, 9)
      y += LH
    }
    y += 3
  }

  // ------------------------------------------------------------ Payment part
  if (doc.kind === 'invoice') {
    if (y > SLIP_TOP - 6) {
      newPage()
    }
    ops.push(...layoutSlip(toQrBillData(doc, issuer), t, SLIP_TOP))
  }

  // Page numbers (skip the bottom area of a page that carries the slip).
  if (pages.length > 1) {
    pages.forEach((p, i) => {
      const hasSlip = doc.kind === 'invoice' && i === pages.length - 1
      p.ops.push({
        t: 'text',
        x: R,
        y: hasSlip ? 14.5 : 289,
        s: t.page(i + 1, pages.length),
        size: 7,
        align: 'right',
        color: 'muted',
      })
    })
  }
  return pages
}
