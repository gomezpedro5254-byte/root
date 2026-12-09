import { describe, expect, it } from 'vitest'
import jsQR from 'jsqr'
import { formatIban, hasValidIbanChecksum, isQrIban, isSwissIban } from './iban'
import { formatQrReference, isValidQrReference, isValidScor, makeQrReference, makeScor } from './reference'
import { buildQrPayload } from './payload'
import { makeQrMatrix, type QrMatrix } from '@root/a4/qr'
import { validateQrBill } from './validate'
import { computeTotals } from './totals'
import { toQrBillData } from './bill'
import { layoutDocument } from './document'
import { renderPdf } from '@root/a4/pdf'
import { toQrText } from './charset'
import { SAMPLE_ISSUER, sampleDocument } from '../sample'

describe('IBAN', () => {
  it('accepts valid CH IBAN and QR-IBAN', () => {
    expect(isSwissIban('CH93 0076 2011 6238 5295 7')).toBe(true)
    expect(isQrIban('CH93 0076 2011 6238 5295 7')).toBe(false)
    expect(isSwissIban('CH44 3199 9123 0008 8901 2')).toBe(true)
    expect(isQrIban('CH44 3199 9123 0008 8901 2')).toBe(true)
  })
  it('rejects wrong checksum, length, and foreign IBANs', () => {
    expect(isSwissIban('CH93 0076 2011 6238 5295 8')).toBe(false)
    expect(isSwissIban('CH93 0076 2011 6238 5295')).toBe(false)
    expect(hasValidIbanChecksum('DE89370400440532013000')).toBe(true)
    expect(isSwissIban('DE89370400440532013000')).toBe(false)
  })
  it('formats in groups of 4', () => {
    expect(formatIban('ch4431999123000889012')).toBe('CH44 3199 9123 0008 8901 2')
  })
})

describe('references', () => {
  it('validates the official QR reference example', () => {
    expect(isValidQrReference('210000000003139471430009017')).toBe(true)
    expect(isValidQrReference('210000000003139471430009018')).toBe(false)
    expect(formatQrReference('210000000003139471430009017')).toBe('21 00000 00003 13947 14300 09017')
  })
  it('generates valid QR references', () => {
    for (const seed of ['1', '2026-041', '1207 2026-041', 'abc', '9'.repeat(40)]) {
      const ref = makeQrReference(seed)
      expect(ref).toHaveLength(27)
      expect(isValidQrReference(ref)).toBe(true)
    }
  })
  it('validates and generates ISO 11649 creditor references', () => {
    expect(isValidScor('RF18539007547034')).toBe(true)
    expect(isValidScor('RF18539007547035')).toBe(false)
    for (const seed of ['2026-041', 'F-12', 'X']) expect(isValidScor(makeScor(seed))).toBe(true)
  })
})

describe('charset', () => {
  it('keeps Latin accents, strips disallowed characters and newlines', () => {
    expect(toQrText('Città  di\nLugano', 70)).toBe('Città di Lugano')
    expect(toQrText('Zürich “Ost” — 😀', 70)).toBe('Zürich "Ost" -')
  })
})

function decode(m: QrMatrix): string | null {
  const scale = 4
  const quiet = 4
  const side = (m.size + quiet * 2) * scale
  const px = new Uint8ClampedArray(side * side * 4).fill(255)
  for (let y = 0; y < m.size; y++)
    for (let x = 0; x < m.size; x++)
      if (m.data[y * m.size + x])
        for (let dy = 0; dy < scale; dy++)
          for (let dx = 0; dx < scale; dx++) {
            const i = (((y + quiet) * scale + dy) * side + (x + quiet) * scale + dx) * 4
            px[i] = px[i + 1] = px[i + 2] = 0
          }
  const res = jsQR(px, side, side)
  return res ? new TextDecoder().decode(new Uint8Array(res.binaryData)) : null
}

describe('Swiss QR payload', () => {
  const doc = sampleDocument()
  const data = toQrBillData(doc, SAMPLE_ISSUER)
  const payload = buildQrPayload(data)

  it('has 31 elements in the SPC 0200 structure', () => {
    const lines = payload.split('\r\n')
    expect(lines).toHaveLength(31)
    expect(lines.slice(0, 3)).toEqual(['SPC', '0200', '1'])
    expect(lines[3]).toBe('CH4431999123000889012')
    expect(lines[4]).toBe('S')
    expect(lines[19]).toBe('CHF')
    expect(lines[27]).toBe('QRR')
    expect(isValidQrReference(lines[28]!)).toBe(true)
    expect(lines[30]).toBe('EPD')
    expect(payload.endsWith('\r\n')).toBe(false)
  })

  it('passes validation', () => {
    expect(validateQrBill(data)).toEqual([])
  })

  it('computes totals with VAT 8.1% and 5-centime rounding', () => {
    const t = computeTotals(doc, 'CHF')
    expect(t.net).toBe(3987.5)
    expect(t.vatLines[0]!.vat).toBe(322.99)
    expect(t.total).toBe(4310.5)
    expect(lines(payload)[18]).toBe('4310.50')
  })

  it('round-trips through a QR decoder byte-for-byte', () => {
    const matrix = makeQrMatrix(payload)
    expect(decode(matrix)).toBe(payload)
  })

  it('flags QR-IBAN with a non-QRR reference', () => {
    const errors = validateQrBill({ ...data, referenceType: 'SCOR', reference: makeScor('1') })
    expect(errors.map((e) => e.code)).toContain('qrIbanNeedsQrr')
  })

  it('lays out an invoice with a payment part and renders a PDF', async () => {
    const pages = layoutDocument(doc, SAMPLE_ISSUER)
    expect(pages.length).toBe(1)
    expect(pages[0]!.ops.some((o) => o.t === 'qr')).toBe(true)
    const bytes = await renderPdf(pages, { title: 'test', author: 'test' })
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
  })

  it('paginates long documents and moves the slip when needed', () => {
    const long = { ...doc, items: Array.from({ length: 40 }, (_, i) => ({ ...doc.items[0]!, id: String(i) })) }
    const pages = layoutDocument(long, SAMPLE_ISSUER)
    expect(pages.length).toBeGreaterThan(1)
    expect(pages.at(-1)!.ops.some((o) => o.t === 'qr')).toBe(true)
  })
})

function lines(p: string) {
  return p.split('\r\n')
}

describe('donation config', () => {
  it('only accepts https links', async () => {
    const { supportLinks } = await import('../../../root/support')
    const links = supportLinks({
      patreon: 'https://www.patreon.com/x',
      kofi: 'javascript:alert(1)',
      githubSponsors: 'http://github.com/sponsors/x',
      openCollective: '',
      liberapay: 'not a url',
    })
    expect(links.map((l) => l.label)).toEqual(['Patreon'])
  })
})

describe('invoice without due date', () => {
  it('omits the due date and payment terms', () => {
    const texts = (d: ReturnType<typeof sampleDocument>) =>
      layoutDocument(d, SAMPLE_ISSUER)[0]!.ops.flatMap((o) => (o.t === 'text' ? [o.s] : []))
    const withDue = texts(sampleDocument())
    const noDue = texts({ ...sampleDocument(), noDueDate: true })
    expect(withDue).toContain('SCADENZA')
    expect(noDue).not.toContain('SCADENZA')
    expect(noDue.some((s) => s.startsWith('Pagabile entro'))).toBe(false)
  })
})
