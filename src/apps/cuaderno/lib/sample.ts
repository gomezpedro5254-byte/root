import { addDays, weekday } from './dates'
import { newId } from '../store'
import type { Data } from '../types'
import type { Strings } from '../uiText'

/** Starter supplies (and, for a pizzeria, four products) in the interface language. */
export function withStarter(d: Data, kind: 'pizzeria' | 'altro' | 'zero', t: Strings, name: string): Data {
  const prodotti = { ...d.prodotti }
  const pizze = { ...d.pizze }
  const list = kind === 'pizzeria' ? t.starterPizzeria : kind === 'altro' ? t.starterOther : []
  for (const [nome, unita] of list) {
    const id = newId()
    prodotti[id] = { id, nome, unita, prezzo: 0, fornitoreId: '', stato: 'ok' }
  }
  if (kind === 'pizzeria')
    for (const nome of t.starterPizze) {
      const id = newId()
      pizze[id] = { id, nome, prezzo: 0, ingredienti: [] }
    }
  const app = d.config.app ?? { nome: '', chiusura: [], avviato: false }
  return { ...d, prodotti, pizze, config: { app: { ...app, nome: name.trim() || app.nome, avviato: true } } }
}

const rand = (i: number) => {
  const s = Math.sin(i * 9301 + 49297) * 233280
  return s - Math.floor(s)
}

/** Sample data (marked demo: true, removable in one go), around `today`. */
export function withDemo(d: Data, t: Strings, today: string): Data {
  const n = { ...d, giorni: { ...d.giorni }, spese: { ...d.spese }, fornitori: { ...d.fornitori }, prodotti: { ...d.prodotti }, pizze: { ...d.pizze }, lista: { ...d.lista } }
  const [s1, s2, s3] = t.sample.suppliers
  n.fornitori['d-f1'] = { id: 'd-f1', nome: s1!, canale: 'whatsapp', contatto: '+41 79 000 00 01', giorno: 2, pagamento: 'contanti', demo: true }
  n.fornitori['d-f2'] = { id: 'd-f2', nome: s2!, canale: 'telefono', contatto: '+41 91 000 00 02', giorno: '', pagamento: 'fattura', demo: true }
  n.fornitori['d-f3'] = { id: 'd-f3', nome: s3!, canale: 'whatsapp', contatto: '+41 79 000 00 03', giorno: 4, pagamento: 'contanti', demo: true }

  const supplies: [string, 'kg' | 'l' | 'pz', number, string, 'ok' | 'poco' | 'finito'][] = [
    ['mozz', 'kg', 12.5, 'd-f2', 'poco'],
    ['farina', 'kg', 1.2, 'd-f3', 'ok'],
    ['pass', 'kg', 2.4, 'd-f3', 'ok'],
    ['cotto', 'kg', 17, 'd-f2', 'ok'],
    ['salame', 'kg', 21, 'd-f2', 'ok'],
    ['cipolla', 'kg', 2.8, 'super', 'ok'],
    ['basilico', 'pz', 1.8, 'super', 'finito'],
    ['scatole', 'pz', 0.45, 'd-f3', 'ok'],
    ['cola', 'pz', 0.95, 'd-f1', 'poco'],
    ['acqua', 'pz', 0.5, 'd-f1', 'ok'],
  ]
  supplies.forEach(([k, unita, prezzo, fornitoreId, stato], i) => {
    n.prodotti[`d-${k}`] = { id: `d-${k}`, nome: t.sample.supplies[i]!, unita, prezzo, fornitoreId, stato, demo: true }
  })

  const products: [string, number, [string, number][]][] = [
    ['marg', 16, [['mozz', 150], ['farina', 200], ['pass', 100], ['basilico', 1]]],
    ['cotto', 19, [['mozz', 150], ['farina', 200], ['pass', 100], ['cotto', 70]]],
    ['diav', 19, [['mozz', 150], ['farina', 200], ['pass', 100], ['salame', 70]]],
    ['fuga', 21, [['mozz', 250], ['farina', 200], ['cipolla', 200]]],
  ]
  products.forEach(([k, prezzo, ing], i) => {
    n.pizze[`d-${k}`] = { id: `d-${k}`, nome: t.sample.products[i]!, prezzo, ingredienti: ing.map(([p, qta]) => ({ prodottoId: `d-${p}`, qta })), demo: true }
  })

  for (let i = 1; i <= 16; i++) {
    const date = addDays(today, -i)
    const wd = weekday(date)
    if (wd === 1 || i === 3 || i === 7) continue // closed on Mondays; two days left "missing"
    const base = wd === 5 || wd === 6 ? 2100 : wd === 0 ? 1700 : 1100
    const locale = Math.round(base * (0.8 + rand(i) * 0.4) * 0.65)
    const asporto = Math.round(base * (0.8 + rand(i + 40) * 0.4) * 0.35)
    const contanti = Math.round((locale + asporto) * (0.28 + rand(i + 80) * 0.12))
    const pizze: Record<string, number> =
      i % 2 === 0
        ? { 'd-marg': 18 + Math.round(rand(i) * 10), 'd-cotto': 9 + Math.round(rand(i + 3) * 6), 'd-diav': 12 + Math.round(rand(i + 5) * 8), 'd-fuga': 5 + Math.round(rand(i + 7) * 5) }
        : {}
    n.giorni[date] = { id: date, date, locale, asporto, contanti, pizze, chiuso: false, demo: true, ts: Date.now() }
  }

  const spese: [number, string, number, 'contanti' | 'fattura' | 'carta', string?][] = [
    [2, 'd-f1', 180, 'contanti'],
    [4, 'd-f3', 240, 'contanti'],
    [5, 'd-f2', 410, 'fattura', addDays(today, 3)],
    [9, 'd-f3', 230, 'contanti'],
    [11, 'super', 64.5, 'carta'],
    [12, 'd-f2', 380, 'fattura', addDays(today, 18)],
  ]
  for (const [ago, fornitoreId, importo, pagamento, scadenza] of spese) {
    const id = `d-s${ago}`
    n.spese[id] = { id, date: addDays(today, -ago), fornitoreId, importo, pagamento, nota: '', scadenza: scadenza ?? '', pagata: false, demo: true, ts: Date.now() }
  }
  n.lista['d-l1'] = { id: 'd-l1', testo: t.sample.listItem, fornitoreId: 'super', demo: true }
  const app = n.config.app ?? { nome: '', chiusura: [], avviato: false }
  n.config = { app: { ...app, chiusura: app.chiusura.length ? app.chiusura : [1], avviato: true } }
  return n
}

export const hasDemo = (d: Data) =>
  [d.giorni, d.spese, d.fornitori, d.prodotti, d.pizze, d.lista].some((c) => Object.values(c).some((x) => (x as { demo?: boolean }).demo))

export function withoutDemo(d: Data): Data {
  const keep = <T extends { demo?: boolean }>(c: Record<string, T>) => Object.fromEntries(Object.entries(c).filter(([, x]) => !x.demo))
  return { ...d, giorni: keep(d.giorni), spese: keep(d.spese), fornitori: keep(d.fornitori), prodotti: keep(d.prodotti), pizze: keep(d.pizze), lista: keep(d.lista) }
}
