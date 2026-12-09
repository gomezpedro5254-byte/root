import type { DocText } from '../docText'
import type { Address, QrBillData } from '../types'
import type { Op } from '@root/a4/draw'
import { fitText, textWidthMm, toPdfText, wrapText } from '@root/a4/fonts'
import { formatSlipAmount } from './format'
import { formatIban } from './iban'
import { buildQrPayload } from './payload'
import { makeQrMatrix } from '@root/a4/qr'
import { formatQrReference, formatScor } from './reference'

/**
 * Payment part with receipt, per the Swiss Implementation Guidelines
 * (Style Guide): 210 × 105 mm, receipt 62 mm, payment part 148 mm,
 * QR code 46 × 46 mm, Swiss cross 7 × 7 mm, fonts 6/8 pt (receipt)
 * and 8/10 pt (payment part).
 */

export const SLIP_HEIGHT = 105
const PT = 25.4 / 72

export function addressToLines(a: Address): string[] {
  const street = [a.street.trim(), a.buildingNumber.trim()].filter(Boolean).join(' ')
  const country = a.country.trim().toUpperCase()
  const town = [a.postalCode.trim(), a.town.trim()].filter(Boolean).join(' ')
  const townLine = country && country !== 'CH' && country !== 'LI' ? `${country}-${town}` : town
  return [a.name.trim(), street, townLine].filter(Boolean)
}

export function formatReference(type: QrBillData['referenceType'], ref: string): string {
  if (type === 'QRR') return formatQrReference(ref)
  if (type === 'SCOR') return formatScor(ref)
  return ''
}

interface Column {
  x: number
  width: number
  head: number // heading size pt
  value: number // value size pt
  gap: number // mm before each new section
}

function section(ops: Op[], col: Column, y: number, heading: string, values: string[]): number {
  let cy = y + col.head * PT
  ops.push({ t: 'text', x: col.x, y: cy, s: toPdfText(heading), size: col.head, bold: true })
  cy += 0.6
  for (const v of values) {
    for (const line of wrapText(v, col.value, col.width)) {
      cy += col.value * PT * 1.15
      ops.push({ t: 'text', x: col.x, y: cy, s: line, size: col.value })
    }
  }
  return cy + col.gap
}

export function layoutSlip(d: QrBillData, text: DocText, top: number): Op[] {
  const ops: Op[] = []
  const Y = (v: number) => top + v

  // Separation lines (dashed) + instruction text.
  ops.push({ t: 'line', x1: 0, y1: Y(0), x2: 210, y2: Y(0), w: 0.2, dash: [1.2, 0.8], color: 'ink' })
  ops.push({ t: 'line', x1: 62, y1: Y(0), x2: 62, y2: Y(105), w: 0.2, dash: [1.2, 0.8], color: 'ink' })
  const sep = toPdfText(text.separate)
  ops.push({ t: 'text', x: 105 - textWidthMm(sep, 6) / 2, y: Y(-1.2), s: sep, size: 6, color: 'muted' })

  const creditorValues = [formatIban(d.iban), ...addressToLines(d.creditor)]
  const ref = formatReference(d.referenceType, d.reference)
  const amount = d.amount !== null ? formatSlipAmount(d.amount) : null

  // ---------------- Receipt (62 mm) ----------------
  const rc: Column = { x: 5, width: 52, head: 6, value: 8, gap: 2.6 }
  ops.push({ t: 'text', x: 5, y: Y(5 + 11 * PT), s: toPdfText(text.receipt), size: 11, bold: true })
  let ry = Y(12)
  ry = section(ops, rc, ry, text.accountPayableTo, creditorValues)
  if (ref) ry = section(ops, rc, ry, text.reference, [ref])
  if (d.debtor) section(ops, rc, ry, text.payableBy, addressToLines(d.debtor))
  else {
    ops.push({ t: 'text', x: 5, y: ry + 6 * PT, s: toPdfText(text.payableByBlank), size: 6, bold: true })
    ops.push({ t: 'corners', x: 5, y: ry + 6 * PT + 1, w: 52, h: 20 })
  }
  // Amount
  ops.push({ t: 'text', x: 5, y: Y(68 + 6 * PT), s: toPdfText(text.currency), size: 6, bold: true })
  ops.push({ t: 'text', x: 18, y: Y(68 + 6 * PT), s: toPdfText(text.amountSlip), size: 6, bold: true })
  ops.push({ t: 'text', x: 5, y: Y(68 + 6 * PT + 3.6), s: d.currency, size: 8 })
  if (amount) ops.push({ t: 'text', x: 18, y: Y(68 + 6 * PT + 3.6), s: amount, size: 8 })
  else ops.push({ t: 'corners', x: 27, y: Y(70.5), w: 30, h: 10 })
  // Acceptance point
  const ap = toPdfText(text.acceptancePoint)
  ops.push({ t: 'text', x: 57, y: Y(82 + 6 * PT), s: ap, size: 6, bold: true, align: 'right' })

  // ---------------- Payment part (148 mm) ----------------
  ops.push({ t: 'text', x: 67, y: Y(5 + 11 * PT), s: toPdfText(text.paymentPart), size: 11, bold: true })
  ops.push({ t: 'qr', x: 67, y: Y(17), size: 46, matrix: makeQrMatrix(buildQrPayload(d)) })

  ops.push({ t: 'text', x: 67, y: Y(68 + 8 * PT), s: toPdfText(text.currency), size: 8, bold: true })
  ops.push({ t: 'text', x: 80, y: Y(68 + 8 * PT), s: toPdfText(text.amountSlip), size: 8, bold: true })
  ops.push({ t: 'text', x: 67, y: Y(68 + 8 * PT + 4.6), s: d.currency, size: 10 })
  if (amount) ops.push({ t: 'text', x: 80, y: Y(68 + 8 * PT + 4.6), s: amount, size: 10 })
  else ops.push({ t: 'corners', x: 78, y: Y(72), w: 40, h: 15 })

  const pc: Column = { x: 118, width: 87, head: 8, value: 10, gap: 3.4 }
  let py = Y(5)
  py = section(ops, pc, py, text.accountPayableTo, creditorValues)
  if (ref) py = section(ops, pc, py, text.reference, [ref])
  if (d.message.trim()) py = section(ops, pc, py, text.additionalInfo, [d.message])
  if (d.debtor) section(ops, pc, py, text.payableBy, addressToLines(d.debtor))
  else {
    ops.push({ t: 'text', x: 118, y: py + 8 * PT, s: fitText(text.payableByBlank, 8, 87, true), size: 8, bold: true })
    ops.push({ t: 'corners', x: 118, y: py + 8 * PT + 1, w: 65, h: 25 })
  }
  return ops
}
