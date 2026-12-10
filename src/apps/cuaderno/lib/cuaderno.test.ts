import { describe, expect, it } from 'vitest'
import { emptyData, type Data } from '../types'
import { cost, foodPct, monthCheck, monthStats, rating, toBuy, todos, unpaid, weekStats, whatsappLink } from './calc'
import { amounts, datesIn, parseInvoice, parseReceipt } from './parse'
import { backupJson, parseBackup, parseData } from '../store'

const base = (): Data => {
  const d = emptyData()
  d.prodotti = {
    mozz: { id: 'mozz', nome: 'Mozzarella', unita: 'kg', prezzo: 12.5, fornitoreId: 'f2', stato: 'poco' },
    far: { id: 'far', nome: 'Farina 00', unita: 'kg', prezzo: 1.2, fornitoreId: '', stato: 'ok' },
    bas: { id: 'bas', nome: 'Basilico', unita: 'pz', prezzo: 0, fornitoreId: 'super', stato: 'finito' },
  }
  d.pizze = {
    marg: { id: 'marg', nome: 'Margherita', prezzo: 16, ingredienti: [{ prodottoId: 'mozz', qta: 150 }, { prodottoId: 'far', qta: 200 }] },
    bas: { id: 'bas', nome: 'Basilico', prezzo: 10, ingredienti: [{ prodottoId: 'bas', qta: 1 }] },
  }
  return d
}

describe('costs', () => {
  it('turns grams into kg and weighs ingredients on the price without VAT', () => {
    const d = base()
    expect(cost(d.pizze.marg!, d).tot).toBeCloseTo(0.15 * 12.5 + 0.2 * 1.2, 6) // 2.115
    expect(foodPct(d.pizze.marg!, d)).toBeCloseTo((2.115 / (16 / 1.081)) * 100, 6) // ≈ 14.3 %
    expect(rating(d.pizze.marg!, d)).toBe('ok')
    expect(rating(d.pizze.bas!, d)).toBe('missing') // ingredient without price
  })
})

describe('cash and reports', () => {
  const today = '2026-12-10' // a Thursday
  const d = base()
  d.config.app = { nome: 'Da Test', chiusura: [1], avviato: true } // closed on Mondays
  d.giorni = {
    '2026-12-01': { id: '2026-12-01', date: '2026-12-01', locale: 600, asporto: 400, contanti: 300, pizze: { marg: 10 }, chiuso: false, ts: 0 },
    '2026-12-02': { id: '2026-12-02', date: '2026-12-02', locale: 0, asporto: 0, contanti: 0, pizze: {}, chiuso: true, ts: 0 },
    '2026-12-04': { id: '2026-12-04', date: '2026-12-04', locale: 1081, asporto: 0, contanti: 81, pizze: { marg: 5 }, chiuso: false, ts: 0 },
  }
  d.spese = {
    s1: { id: 's1', date: '2026-12-04', fornitoreId: 'f2', importo: 200, pagamento: 'contanti', nota: '', scadenza: '', pagata: false, ts: 0 },
    s2: { id: 's2', date: '2026-11-20', fornitoreId: 'f2', importo: 410, pagamento: 'fattura', nota: '', scadenza: '2026-12-08', pagata: false, ts: 0 },
    s3: { id: 's3', date: '2026-12-05', fornitoreId: '', importo: 90, pagamento: 'fattura', nota: '', scadenza: '', pagata: false, ts: 0 },
  }

  it('finds missing cash closes, skipping closing days and days before the first one', () => {
    const c = monthCheck(d, '2026-12', today)
    // Dec 7 is a Monday (closed); Dec 10 is today.
    expect(c.miss).toEqual(['2026-12-03', '2026-12-05', '2026-12-06', '2026-12-08', '2026-12-09'])
    expect(c.ok).toBe(3)
    expect(c.prodNoPrice).toBe(1)
    expect(c.pizzeIncomplete).toBe(1)
  })

  it('adds up the month with Swiss VAT', () => {
    const m = monthStats(d, '2026-12')
    expect(m.open).toBe(2)
    expect(m.totale).toBe(2081)
    expect(m.cardTwint).toBe(2081 - 381)
    expect(m.netto).toBeCloseTo(600 / 1.081 + 400 / 1.026 + 1000, 6)
    expect(m.spese).toBe(290)
    expect(m.sold.marg).toBe(15)
  })

  it('builds the week with best and weakest day', () => {
    const w = weekStats(d, '2026-11-30', today)
    expect(w.best?.date).toBe('2026-12-04')
    expect(w.worst?.date).toBe('2026-12-01')
    expect(w.miss).toEqual(['2026-12-03', '2026-12-05', '2026-12-06'])
  })

  it('lists invoices to pay, due 30 days after the date when no due date is known', () => {
    expect(unpaid(d).map((s) => [s.id, s.due])).toEqual([
      ['s2', '2026-12-08'],
      ['s3', '2027-01-04'],
    ])
    const t = todos(d, today)
    expect(t[0]).toMatchObject({ kind: 'missingDays', days: ['2026-12-03', '2026-12-05', '2026-12-06', '2026-12-08', '2026-12-09'] })
    expect(t[1]).toMatchObject({ kind: 'invoices', count: 1, overdue: 1, total: 410, tone: 'bad' })
  })

  it('puts low and finished supplies on the shopping list', () => {
    expect(toBuy(d).map((x) => [x.nome, x.stato, x.f])).toEqual([
      ['Basilico', 'finito', 'super'],
      ['Mozzarella', 'poco', 'f2'],
    ])
  })

  it('makes WhatsApp links from Swiss numbers', () => {
    expect(whatsappLink('079 123 45 67', 'Ciao')).toBe('https://wa.me/41791234567?text=Ciao')
    expect(whatsappLink('+41 79 123 45 67', 'a b')).toBe('https://wa.me/41791234567?text=a%20b')
    expect(whatsappLink('123', 'x')).toBe('')
  })
})

describe('reading invoices', () => {
  it('reads Swiss amounts', () => {
    expect(amounts("Totale CHF 1'234.50")).toEqual([1234.5])
    expect(amounts('Summe 1.234,50 und 12.–')).toEqual([1234.5, 12])
  })

  it('reads dates in many forms', () => {
    expect(datesIn('Data 03.11.2026')).toEqual(['2026-11-03'])
    expect(datesIn('Rechnung vom 5. Dezember 2026')).toEqual(['2026-12-05'])
    expect(datesIn('31.02.2026')).toEqual([])
  })

  it('finds total, dates, due date, supplier, number and prices on an invoice', () => {
    const text = [
      'FORMAGGI TICINO SA',
      'Via Cantonale 4, 6900 Lugano',
      'Fattura n. 2026-0451',
      'Data fattura: 02.12.2026',
      'Mozzarella fior di latte  5  12.80  64.00',
      'Imponibile 380.00',
      'IVA 2.6% 9.88',
      'Totale fattura CHF 389.88',
      'Pagamento: 30 giorni netto',
      'IBAN CH93 0076 2011 6238 5295 7',
    ].join('\n')
    const r = parseInvoice(text, {
      today: '2026-12-10',
      fornitori: [{ id: 'f9', nome: 'Altro fornitore' }],
      prodotti: [{ id: 'mozz', nome: 'Mozzarella', unita: 'kg' }],
    })
    expect(r).toMatchObject({
      totale: 389.88,
      sure: true,
      data: '2026-12-02',
      scadenza: '2027-01-01',
      fornitoreId: '',
      fornitoreNome: 'FORMAGGI TICINO SA',
      numero: '2026-0451',
      pagamento: 'fattura',
    })
    expect(r.prezzi).toEqual([{ prodottoId: 'mozz', nome: 'Mozzarella', unita: 'kg', prezzo: 12.8, riga: 'Mozzarella fior di latte 5 12.80 64.00' }])
  })

  it('recognises a known supplier and a card payment', () => {
    const r = parseInvoice('Molino Rossi\nQuittung 04.12.2026\nTotal 48.20\nVisa', { today: '2026-12-10', fornitori: [{ id: 'm', nome: 'Molino Rossi (esempio)' }] })
    expect(r).toMatchObject({ fornitoreId: 'm', totale: 48.2, pagamento: 'carta', data: '2026-12-04' })
  })

  it('reads a till Z report', () => {
    expect(parseReceipt('Z-BON\nBar 412.50\nKarte 980.00\nTWINT 120.00\nTotal 1512.50')).toEqual({
      totale: 1512.5,
      contanti: 412.5,
      carta: 980,
      twint: 120,
    })
  })
})

describe('backup', () => {
  it('round-trips and accepts the original Cuaderno format', () => {
    const d = base()
    d.config.app = { nome: 'X', chiusura: [1, 1, 9], avviato: true }
    const back = parseBackup(JSON.parse(backupJson(d, '2026-12-10')))
    expect(back.pizze.marg?.ingredienti).toHaveLength(2)
    expect(back.config.app?.chiusura).toEqual([1])
    expect(() => parseBackup({ app: 'other', data: {} })).toThrow('bad-file')
  })

  it('drops invalid records', () => {
    const d = parseData({
      giorni: { bad: { date: 'x' }, '2026-12-01': { locale: '120.5', asporto: -3, pizze: { '<b>': 2 } } },
      spese: { s: { date: '2026-12-01', importo: 'abc', pagamento: 'bitcoin', scadenza: '2027-01-01' } },
      prodotti: { p: { nome: '  ' } },
    })
    expect(Object.keys(d.giorni)).toEqual(['2026-12-01'])
    expect(d.giorni['2026-12-01']).toMatchObject({ locale: 120.5, asporto: 0, pizze: { b: 2 } })
    expect(d.spese.s).toMatchObject({ importo: 0, pagamento: 'contanti', scadenza: '' })
    expect(d.prodotti).toEqual({})
  })
})
