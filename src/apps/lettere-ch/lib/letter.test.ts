import { describe, expect, it } from 'vitest'
import { layoutLetter, longDate } from './letter'
import { countPlaceholders, getTemplate } from '../templates'
import { applyTemplate, EMPTY_PERSON, HANDOFF_FORMAT, letterFromHandoff, newLetter, parseBackup, switchLanguage } from '../store'
import { renderPdf } from '@root/a4/pdf'
import { LETTER_LANGS, TEMPLATE_IDS } from '../types'

const sender = { ...EMPTY_PERSON, name: 'Laura Fontana', street: 'Via Nassa', buildingNumber: '5', postalCode: '6900', town: 'Lugano' }

function texts(pages: ReturnType<typeof layoutLetter>) {
  return pages.flatMap((p) => p.ops.flatMap((o) => (o.t === 'text' ? [o.s] : [])))
}

describe('lettere-ch', () => {
  it('has every template in IT, DE, FR and EN', () => {
    for (const lang of LETTER_LANGS)
      for (const id of TEMPLATE_IDS) {
        const tpl = getTemplate(id, lang)
        if (id !== 'free') expect(tpl.subject.length && tpl.body.length).toBeGreaterThan(0)
      }
  })

  it('formats long dates per language', () => {
    expect(longDate('2026-12-09', 'it')).toBe('9 dicembre 2026')
    expect(longDate('2026-12-09', 'de')).toBe('9. Dezember 2026')
    expect(longDate('2026-12-09', 'fr')).toBe('9 décembre 2026')
    expect(longDate('2026-12-09', 'en')).toBe('9 December 2026')
  })

  it('translates untouched text when the language changes, keeps edited text', () => {
    const it = newLetter('it', 'cancel-contract', sender)
    const de = switchLanguage(it, 'de')
    expect(de.subject).toBe(getTemplate('cancel-contract', 'de').subject)
    expect(de.closing).toBe('Freundliche Grüsse')
    const edited = switchLanguage({ ...it, body: 'Testo mio' }, 'fr')
    expect(edited.body).toBe('Testo mio')
  })

  it('marks tenancy termination as registered mail', () => {
    const l = applyTemplate(newLetter('de'), 'cancel-rent')
    expect(l.registered).toBe(true)
    expect(texts(layoutLetter(l, sender))).toContain('EINSCHREIBEN')
  })

  it('counts placeholders left to complete', () => {
    const tpl = getTemplate('cancel-contract', 'it')
    expect(countPlaceholders(tpl.subject, tpl.body)).toBeGreaterThan(0)
    expect(countPlaceholders('Nessun segnaposto')).toBe(0)
  })

  it('paginates long letters and renders a PDF', async () => {
    const long = { ...newLetter('it'), body: Array.from({ length: 30 }, () => getTemplate('complaint', 'it').body).join('\n\n') }
    const pages = layoutLetter(long, sender)
    expect(pages.length).toBeGreaterThan(1)
    const bytes = await renderPdf(pages, { title: 't', author: 't' })
    expect(new TextDecoder().decode(bytes.slice(0, 5))).toBe('%PDF-')
  })

  it('rejects foreign backups and clips imported fields', () => {
    expect(parseBackup({ format: 'other' })).toBeNull()
    const b = parseBackup({ format: 'root/lettere backup', sender: { name: 'x'.repeat(500) }, letter: { lang: 'xx', body: 42 } })
    expect(b!.sender.name).toHaveLength(70)
    expect(b!.letter.lang).toBe('it')
    expect(b!.letter.body).toBe('')
  })
})

describe('Word export', () => {
  it('produces a valid .docx zip with the letter text', async () => {
    const { renderDocx } = await import('@root/docx')
    const { crc32 } = await import('@root/zip')
    const { letterToDocx } = await import('./letter')
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926)
    const l = { ...newLetter('fr', 'complaint', sender), registered: true, enclosures: 'Copie <reçu> & photos' }
    const bytes = renderDocx(letterToDocx(l, sender), { title: 'x' })
    expect([...bytes.slice(0, 4)]).toEqual([0x50, 0x4b, 0x03, 0x04])
    const text = new TextDecoder().decode(bytes)
    expect(text).toContain('word/document.xml')
    expect(text).toContain('RECOMMANDÉ')
    expect(text).toContain('Copie &lt;reçu&gt; &amp; photos')
    expect(text).toContain('Laura Fontana')
  })
})

describe('lettere-ch: letter prepared by root / scadenze', () => {
  const now = 1_800_000_000_000
  const h = (over: Record<string, unknown> = {}) => ({
    format: HANDOFF_FORMAT, v: 1, ts: now - 1000, templateId: 'cancel-contract', lang: 'de',
    recipient: { name: 'Swisscom AG', postalCode: '3050', town: 'Bern' }, number: 'K-123', holder: 'Ana Rossi', ends: '2027-02-28', ...over,
  })
  it('fills number, holder and end date in the template', () => {
    const l = letterFromHandoff(h(), { ...EMPTY_PERSON, name: 'Ana' }, now)!
    expect(l.templateId).toBe('cancel-contract')
    expect(l.lang).toBe('de')
    expect(l.subject).toBe('Kündigung des Vertrags Nr. K-123')
    expect(l.body).toContain('lautend auf Ana Rossi')
    expect(l.body).toContain('per 28.02.2027')
    expect(l.recipient.town).toBe('Bern')
  })
  it('leaves placeholders when a value is missing and uses the sender name', () => {
    const l = letterFromHandoff(h({ lang: 'it', number: '', holder: '' }), { ...EMPTY_PERSON, name: 'Ana' }, now)!
    expect(l.subject).toContain('[numero contratto]')
    expect(l.body).toContain('intestato a Ana')
  })
  it('rent letters keep the address placeholder and are registered', () => {
    const l = letterFromHandoff(h({ templateId: 'cancel-rent', lang: 'it' }), EMPTY_PERSON, now)!
    expect(l.registered).toBe(true)
    expect(l.body).toContain('del 28.02.2027')
    expect(l.subject).toContain('[indirizzo dell’appartamento]')
  })
  it('ignores other formats and stale hand-offs', () => {
    expect(letterFromHandoff(h({ format: 'x' }), EMPTY_PERSON, now)).toBeNull()
    expect(letterFromHandoff(h({ ts: now - 16 * 60_000 }), EMPTY_PERSON, now)).toBeNull()
    expect(letterFromHandoff(undefined, EMPTY_PERSON, now)).toBeNull()
  })
})
