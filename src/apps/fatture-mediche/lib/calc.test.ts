import { describe, expect, it } from 'vitest'
import { chf, franchiseFor, parseAmount, shares, summarize } from './calc'
import type { Bill, Person } from '../types'

const adult: Person = { id: 'a', name: 'Laura', type: 'adult', franchise: { '2026': 300 } }
const child: Person = { id: 'c', name: 'Leo', type: 'child', franchise: {} }
let n = 0
const bill = (over: Partial<Bill>): Bill => ({
  id: `b${n++}`, personId: 'a', date: '2026-03-01', provider: 'Dr. X', amount: 100, kind: 'garant',
  paid: false, sent: false, reimbursed: null, note: '', files: [], ...over,
})

describe('fatture-mediche: franchise and 10 %', () => {
  it('fills the franchise first, then charges 10 %', () => {
    const bills = [bill({ amount: 200, date: '2026-01-10' }), bill({ amount: 400, date: '2026-02-10' })]
    const s = shares(adult, '2026', bills)
    expect(s.get(bills[0]!.id)).toBe(200) // all franchise
    expect(s.get(bills[1]!.id)).toBe(130) // 100 franchise + 10 % of 300
    const sum = summarize(adult, '2026', bills)
    expect(sum).toMatchObject({ covered: 600, share: 330, franchiseUsed: 300, capUsed: 30, refundExpected: 270 })
  })

  it('counts bills in date order, not entry order', () => {
    const late = bill({ amount: 1000, date: '2026-09-01' })
    const early = bill({ amount: 300, date: '2026-01-01' })
    const s = shares(adult, '2026', [late, early])
    expect(s.get(early.id)).toBe(300)
    expect(s.get(late.id)).toBe(100)
  })

  it('stops the 10 % at the yearly cap (700 adults, 350 children)', () => {
    const big = [bill({ amount: 20_000 })]
    expect(summarize(adult, '2026', big)).toMatchObject({ share: 1000, capUsed: 700 })
    const kid = [bill({ personId: 'c', amount: 20_000 })]
    expect(summarize(child, '2026', kid)).toMatchObject({ franchise: 0, share: 350 })
  })

  it('keeps not-covered bills apart and splits garant / payant', () => {
    const bills = [
      bill({ amount: 500, kind: 'payant', date: '2026-01-01' }),
      bill({ amount: 500, kind: 'garant', date: '2026-02-01', reimbursed: 400 }),
      bill({ amount: 250, kind: 'out', date: '2026-03-01' }),
    ]
    expect(summarize(adult, '2026', bills)).toMatchObject({
      payToInsurer: 320, // 300 franchise + 20
      refundExpected: 450, // 500 − 50
      refundReceived: 400,
      notCovered: 250,
      outOfPocket: 620,
      total: 1250,
    })
  })

  it('ignores other years and other people', () => {
    const bills = [bill({ date: '2025-12-31' }), bill({ personId: 'c' })]
    expect(summarize(adult, '2026', bills).total).toBe(0)
  })

  it('carries the franchise forward to later years', () => {
    expect(franchiseFor(adult, '2027')).toBe(300)
    expect(franchiseFor({ ...adult, franchise: { '2025': 2500 } }, '2026')).toBe(2500)
    expect(franchiseFor(child, '2026')).toBe(0)
  })

  it('parses and formats amounts', () => {
    expect(parseAmount('120,50')).toBe(120.5)
    expect(parseAmount("CHF 1'234.5")).toBe(1234.5)
    expect(parseAmount('-5')).toBeNull()
    expect(parseAmount('abc')).toBeNull()
    expect(chf(1234.5)).toBe('1’234.50')
  })
})

import { attachmentName, billsCsv } from './export'

describe('fatture-mediche: export', () => {
  it('writes a safe semicolon CSV and tidy file names', () => {
    const b = bill({ provider: '=HYPERLINK("x")', note: 'a;b', amount: 80, kind: 'out' })
    const csv = billsCsv([b], [adult], new Map(), {
      date: 'Data', person: 'Persona', provider: 'Fornitore', amount: 'Importo', kind: 'Tipo',
      kinds: { garant: 'G', payant: 'P', out: 'Non coperta' }, share: 'A tuo carico', paid: 'Pagata', sent: 'Inviata',
      reimbursed: 'Rimborsato', note: 'Nota', yes: 'sì', no: 'no',
    })
    expect(csv.startsWith('﻿Data;Persona')).toBe(true)
    expect(csv).toContain(`2026-03-01;Laura;"'=HYPERLINK(""x"")";80.00;Non coperta;80.00;no;;;"a;b"`)
    expect(attachmentName({ ...b, provider: 'Dr. Müller & Co' }, 'Laura', 1, 'scan.PDF')).toBe('2026-03-01_Laura_Dr-Muller-Co_80.00_2.pdf')
  })
})
