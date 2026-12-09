import type { BillDocument, Currency, VatRate } from '../types'

export interface VatLine {
  rate: VatRate
  base: number
  vat: number
}

export interface Totals {
  net: number
  vatLines: VatLine[]
  rounding: number
  total: number
}

export function round2(n: number): number {
  return Math.round((n + Number.EPSILON) * 100) / 100
}

export function round05(n: number): number {
  return Math.round((n + Number.EPSILON) * 20) / 20
}

export function lineTotal(quantity: number, unitPrice: number): number {
  const q = Number.isFinite(quantity) ? quantity : 0
  const p = Number.isFinite(unitPrice) ? unitPrice : 0
  return round2(q * p)
}

export function computeTotals(doc: Pick<BillDocument, 'items' | 'vatEnabled' | 'round5'>, currency: Currency): Totals {
  const bases = new Map<VatRate, number>()
  let net = 0
  for (const item of doc.items) {
    const amount = lineTotal(item.quantity, item.unitPrice)
    net += amount
    const rate = doc.vatEnabled ? item.vatRate : 0
    bases.set(rate, (bases.get(rate) ?? 0) + amount)
  }
  net = round2(net)

  const vatLines: VatLine[] = []
  if (doc.vatEnabled) {
    for (const [rate, base] of [...bases.entries()].sort((a, b) => a[0] - b[0])) {
      if (rate === 0) continue
      vatLines.push({ rate, base: round2(base), vat: round2((base * rate) / 100) })
    }
  }
  const gross = round2(net + vatLines.reduce((s, l) => s + l.vat, 0))
  const total = doc.round5 && currency === 'CHF' ? round2(round05(gross)) : gross
  return { net, vatLines, rounding: round2(total - gross), total }
}
