import { addDays, addMonths, daysBetween, daysInMonth, monthOf, weekday } from './dates'
import type { Data, Fornitore, Giorno, Pizza, Spesa } from '../types'

/** Swiss VAT: 8.1 % at the table, 2.6 % for takeaway food. */
export const VAT_TABLE = 8.1
export const VAT_TAKEAWAY = 2.6
/** Ingredients ≤ 30 % of the net price = good, > 38 % = low margin. */
export const PCT_GOOD = 30
export const PCT_WARN = 38

export const round2 = (n: number) => Math.round(n * 100) / 100
export const values = <T>(r: Record<string, T>) => Object.values(r)
export const byName = (a: { nome: string }, b: { nome: string }) => a.nome.localeCompare(b.nome, 'it')

export const dayTotal = (g: Pick<Giorno, 'locale' | 'asporto'>) => (g.locale || 0) + (g.asporto || 0)
export const closedWeekdays = (d: Data) => d.config.app?.chiusura ?? []

/** Recipe quantities are in g / ml / pieces; prices per kg / l / piece. */
const factor = (unit: string) => (unit === 'kg' || unit === 'l' ? 0.001 : 1)

export interface Cost {
  tot: number
  /** Ingredients without a price (or deleted). */
  miss: number
  empty: boolean
}

export function cost(p: Pick<Pizza, 'ingredienti'>, d: Data): Cost {
  let tot = 0
  let miss = 0
  for (const i of p.ingredienti) {
    const pr = d.prodotti[i.prodottoId]
    if (!pr || !pr.prezzo) {
      miss++
      continue
    }
    tot += (i.qta || 0) * factor(pr.unita) * pr.prezzo
  }
  return { tot, miss, empty: p.ingredienti.length === 0 }
}

/** Weight of the ingredients on the price without VAT, in %. */
export function foodPct(p: Pick<Pizza, 'ingredienti' | 'prezzo'>, d: Data): number {
  const net = (p.prezzo || 0) / (1 + VAT_TABLE / 100)
  return net > 0 ? (cost(p, d).tot / net) * 100 : 0
}

export type Rating = 'ok' | 'warn' | 'bad' | 'missing'
export function rating(p: Pizza, d: Data): Rating {
  const c = cost(p, d)
  if (c.empty || c.miss || !p.prezzo) return 'missing'
  const pct = foodPct(p, d)
  return pct <= PCT_GOOD ? 'ok' : pct <= PCT_WARN ? 'warn' : 'bad'
}

/** Suppliers paid in cash on that day (cash that left the till). */
export const cashPaidOn = (d: Data, date: string) =>
  values(d.spese)
    .filter((s) => s.date === date && s.pagamento === 'contanti')
    .reduce((a, s) => a + s.importo, 0)

/** First day with a cash close: earlier days are never "missing". */
export const firstDay = (d: Data, today: string) => Object.keys(d.giorni).sort()[0] ?? today

/** Is a cash close expected on that day (past, after the first one, not a closing day)? */
function expected(d: Data, date: string, today: string, first: string) {
  return date < today && date >= first && !closedWeekdays(d).includes(weekday(date))
}

export interface MonthCheck {
  /** Days without a cash close. */
  miss: string[]
  expected: number
  ok: number
  prodNoPrice: number
  pizzeIncomplete: number
}

export function monthCheck(d: Data, month: string, today: string): MonthCheck {
  const first = firstDay(d, today)
  const miss: string[] = []
  let exp = 0
  let ok = 0
  for (let i = 1; i <= daysInMonth(month); i++) {
    const date = `${month}-${String(i).padStart(2, '0')}`
    if (date >= today) break
    const g = d.giorni[date]
    if (g) {
      exp++
      ok++
    } else if (expected(d, date, today, first)) {
      exp++
      miss.push(date)
    }
  }
  return {
    miss,
    expected: exp,
    ok,
    prodNoPrice: values(d.prodotti).filter((p) => !p.prezzo).length,
    pizzeIncomplete: values(d.pizze).filter((p) => rating(p, d) === 'missing').length,
  }
}

export interface Totals {
  open: number
  locale: number
  asporto: number
  contanti: number
  totale: number
  cardTwint: number
  netto: number
  iva: number
  spese: number
  risultato: number
  media: number
  /** Product id → units sold (from the days where it was recorded). */
  sold: Record<string, number>
}

function totals(days: Giorno[], spese: Spesa[]): Totals {
  const t = { open: 0, locale: 0, asporto: 0, contanti: 0, sold: {} as Record<string, number> }
  for (const g of days) {
    if (g.chiuso) continue
    t.open++
    t.locale += g.locale
    t.asporto += g.asporto
    t.contanti += g.contanti
    for (const [id, n] of Object.entries(g.pizze)) t.sold[id] = (t.sold[id] ?? 0) + n
  }
  const totale = t.locale + t.asporto
  const netto = t.locale / (1 + VAT_TABLE / 100) + t.asporto / (1 + VAT_TAKEAWAY / 100)
  const speseTot = spese.reduce((a, s) => a + s.importo, 0)
  return {
    ...t,
    totale,
    cardTwint: Math.max(0, totale - t.contanti),
    netto,
    iva: totale - netto,
    spese: speseTot,
    risultato: netto - speseTot,
    media: t.open ? totale / t.open : 0,
  }
}

export interface MonthStats extends Totals {
  /** Supplier id ('altro' for none) → spent. */
  perSupplier: Record<string, number>
}

export function monthStats(d: Data, month: string): MonthStats {
  const spese = values(d.spese).filter((s) => s.date.startsWith(month))
  const perSupplier: Record<string, number> = {}
  for (const s of spese) {
    const k = s.fornitoreId || 'altro'
    perSupplier[k] = (perSupplier[k] ?? 0) + s.importo
  }
  return { ...totals(values(d.giorni).filter((g) => g.date.startsWith(month)), spese), perSupplier }
}

export interface WeekDay {
  date: string
  tot: number | null
  chiuso: boolean
  missing: boolean
}

export interface WeekStats extends Totals {
  start: string
  days: WeekDay[]
  miss: string[]
  best: WeekDay | null
  worst: WeekDay | null
  /** The week is not over yet. */
  current: boolean
}

export function weekStats(d: Data, start: string, today: string): WeekStats {
  const first = firstDay(d, today)
  const end = addDays(start, 6)
  const days: WeekDay[] = []
  const recorded: Giorno[] = []
  for (let i = 0; i < 7; i++) {
    const date = addDays(start, i)
    const g = d.giorni[date]
    if (g) recorded.push(g)
    const missing = !g && expected(d, date, today, first)
    days.push({ date, tot: g && !g.chiuso ? dayTotal(g) : null, chiuso: !!g?.chiuso, missing })
  }
  const withTot = days.filter((x) => x.tot !== null).sort((a, b) => b.tot! - a.tot!)
  return {
    ...totals(
      recorded,
      values(d.spese).filter((s) => s.date >= start && s.date <= end),
    ),
    start,
    days,
    miss: days.filter((x) => x.missing).map((x) => x.date),
    best: withTot[0] ?? null,
    worst: withTot.length > 1 ? withTot[withTot.length - 1]! : null,
    current: end >= today,
  }
}

export interface Unpaid extends Spesa {
  due: string
}

/** Invoices still to pay, the earliest due first. */
export const unpaid = (d: Data): Unpaid[] =>
  values(d.spese)
    .filter((s) => s.pagamento === 'fattura' && !s.pagata)
    .map((s) => ({ ...s, due: s.scadenza || addDays(s.date, 30) }))
    .sort((a, b) => a.due.localeCompare(b.due))

export interface ToBuy {
  kind: 'stock' | 'list'
  id: string
  nome: string
  stato?: 'poco' | 'finito'
  /** Supplier id or 'altro'. */
  f: string
}

/** Supplies running low or finished, plus free-text shopping list. */
export const toBuy = (d: Data): ToBuy[] => [
  ...values(d.prodotti)
    .filter((p) => p.stato === 'poco' || p.stato === 'finito')
    .sort(byName)
    .map((p) => ({ kind: 'stock' as const, id: p.id, nome: p.nome, stato: p.stato as 'poco' | 'finito', f: p.fornitoreId || 'altro' })),
  ...values(d.lista).map((l) => ({ kind: 'list' as const, id: l.id, nome: l.testo, f: l.fornitoreId || 'altro' })),
]

/** Average takings per weekday over the last 90 days, best first. */
export function weekdayAverages(d: Data, today: string) {
  const from = addDays(today, -90)
  const by: Record<number, number[]> = {}
  for (const g of values(d.giorni)) {
    if (g.date < from || g.chiuso) continue
    ;(by[weekday(g.date)] ??= []).push(dayTotal(g))
  }
  return Object.entries(by)
    .map(([w, xs]) => ({ weekday: Number(w), avg: xs.reduce((a, b) => a + b, 0) / xs.length, n: xs.length }))
    .sort((a, b) => b.avg - a.avg)
}

/** Products from the least to the most profitable (ingredient weight on the price). */
export function leastProfitable(d: Data) {
  const ok = values(d.pizze).filter((p) => rating(p, d) !== 'missing')
  return {
    list: ok.map((p) => ({ p, pct: foodPct(p, d), cost: cost(p, d).tot })).sort((a, b) => b.pct - a.pct),
    skipped: values(d.pizze).length - ok.length,
  }
}

/** Things to do, most urgent first (the Today screen shows the first three). */
export type Todo =
  | { kind: 'missingDays'; days: string[]; tone: 'bad' }
  | { kind: 'invoices'; count: number; overdue: number; total: number; tone: 'bad' | 'warn' }
  | { kind: 'lastWeek'; start: string; total: number; change: number | null; missing: number; visits: Fornitore[]; tone: 'info' }
  | { kind: 'monthReport'; month: string; tone: 'warn' }
  | { kind: 'delivery'; supplier: Fornitore; tone: 'info' }
  | { kind: 'shopping'; count: number; tone: 'info' }

export function todos(d: Data, today: string): Todo[] {
  const out: Todo[] = []
  const month = monthOf(today)
  const dom = Number(today.slice(8))
  let missing = monthCheck(d, month, today).miss
  if (dom <= 7) missing = missing.concat(monthCheck(d, addMonths(month, -1), today).miss)
  missing = missing.filter((x) => daysBetween(x, today) <= 7).sort()
  if (missing.length) out.push({ kind: 'missingDays', days: missing, tone: 'bad' })

  const soon = unpaid(d).filter((s) => daysBetween(today, s.due) <= 7)
  if (soon.length) {
    const overdue = soon.filter((s) => s.due < today).length
    out.push({ kind: 'invoices', count: soon.length, overdue, total: soon.reduce((a, s) => a + s.importo, 0), tone: overdue ? 'bad' : 'warn' })
  }

  const wd = weekday(today)
  if (wd === 1 || wd === 2) {
    const start = addDays(weekStartOf(today), -7)
    const w = weekStats(d, start, today)
    if (w.open > 0) {
      const prev = weekStats(d, addDays(start, -7), today)
      const visits = values(d.fornitori)
        .filter((f) => f.giorno !== '')
        .sort((a, b) => ((a.giorno as number) + 6) % 7 - (((b.giorno as number) + 6) % 7))
      out.push({
        kind: 'lastWeek',
        start,
        total: w.totale,
        change: prev.totale > 0 ? Math.round(((w.totale - prev.totale) / prev.totale) * 100) : null,
        missing: w.miss.length,
        visits,
        tone: 'info',
      })
    }
  }

  if (dom >= 26 || dom <= 5) {
    const m = dom >= 26 ? month : addMonths(month, -1)
    const c = monthCheck(d, m, today)
    if (c.expected > 0 && (c.miss.length || c.prodNoPrice || c.pizzeIncomplete)) out.push({ kind: 'monthReport', month: m, tone: 'warn' })
  }

  const tomorrow = (wd + 1) % 7
  for (const f of values(d.fornitori).filter((x) => x.giorno === tomorrow)) out.push({ kind: 'delivery', supplier: f, tone: 'info' })

  const n = toBuy(d).length
  if (n) out.push({ kind: 'shopping', count: n, tone: 'info' })
  return out
}

const weekStartOf = (s: string) => addDays(s, -((weekday(s) + 6) % 7))

/** Is the app still empty (first visit)? */
export const isEmpty = (d: Data) =>
  !d.config.app?.avviato && !values(d.prodotti).length && !values(d.giorni).length && !values(d.pizze).length

/** WhatsApp link for an order (Swiss numbers: 079… → 4179…). '' if no usable number. */
export function whatsappLink(contact: string, text: string): string {
  let n = contact.replace(/\D/g, '')
  if (n.startsWith('00')) n = n.slice(2)
  else if (n.startsWith('0') && n.length >= 9) n = '41' + n.slice(1)
  return n.length >= 9 ? `https://wa.me/${n}?text=${encodeURIComponent(text)}` : ''
}
