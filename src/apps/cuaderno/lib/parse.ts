/**
 * Reads the useful numbers out of the text of an invoice or a till receipt
 * (from Tesseract or from a PDF). Italian, German, French and English words.
 * Everything here is a best guess: the app always lets people check it.
 */

const fold = (s: string) =>
  String(s || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
const words = (s: string) =>
  fold(s)
    .replace(/[^a-z0-9 ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
const pad = (n: number) => String(n).padStart(2, '0')
const isoOf = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`
const addDays = (s: string, n: number) => {
  const [y, m, d] = s.split('-').map(Number)
  const x = new Date(y!, m! - 1, d! + n)
  return isoOf(x.getFullYear(), x.getMonth() + 1, x.getDate())
}

export const textLines = (t: string) =>
  String(t)
    .replace(/ /g, ' ')
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+/g, ' ').trim())
    .filter(Boolean)

/* ---- amounts: 1'234.50 · 1.234,50 · 1,234.50 · 12.50 · 12,50 · 12.– ---- */

const AMOUNT = /(^|[^\w.,'’´])(\d{1,3}(?:['’´]\d{3})+[.,]\d{2}|\d{1,3}(?:\.\d{3})+,\d{2}|\d{1,3}(?:,\d{3})+\.\d{2}|\d+[.,]\d{2}|\d+[.,][-–—])(?!\d)/g

function toNumber(s: string): number {
  s = s.replace(/['’´]/g, '')
  if (/[-–—]$/.test(s)) return parseFloat(s.replace(/[.,][-–—]$/, ''))
  const c = s.lastIndexOf(',')
  const d = s.lastIndexOf('.')
  if (c >= 0 && d >= 0) {
    const k = Math.max(c, d)
    s = s.slice(0, k).replace(/[.,]/g, '') + '.' + s.slice(k + 1)
  } else s = s.replace(',', '.')
  return parseFloat(s)
}

/** Every amount in a line of text, in order. */
export function amounts(line: string): number[] {
  const out: number[] = []
  const s = String(line).replace(/(\d)\s+([.,])\s*(\d{2})(?!\d)/g, '$1$2$3')
  AMOUNT.lastIndex = 0
  let m: RegExpExecArray | null
  while ((m = AMOUNT.exec(s))) {
    const n = toNumber(m[2]!)
    if (Number.isFinite(n) && n > 0 && n < 1e7) out.push(n)
  }
  return out
}

/** Amounts on a line, or on the next one or two (when the label and the number are split). */
function amountsNear(lines: string[], i: number): number[] {
  let a = amounts(lines[i]!)
  if (a.length) return a
  for (let k = 1; k <= 2 && i + k < lines.length; k++) {
    a = amounts(lines[i + k]!)
    if (a.length && !/[a-z]{6,}/i.test(lines[i + k]!.replace(/chf|eur|fr\.?/gi, ''))) return a
  }
  return []
}

/* ---- dates ---- */

const MONTHS: Record<string, number> = {
  jan: 1, gen: 1, feb: 2, fev: 2, mar: 3, mae: 3, apr: 4, avr: 4, mai: 5, mag: 5, may: 5, jun: 6, giu: 6, jul: 7, lug: 7,
  aug: 8, ago: 8, aou: 8, sep: 9, set: 9, oct: 10, okt: 10, ott: 10, nov: 11, dec: 12, dez: 12, dic: 12,
}
function monthNumber(w: string): number {
  w = fold(w).replace(/[^a-z]/g, '')
  if (w.length < 3) return 0
  if (w.startsWith('juil')) return 7
  if (w.startsWith('juin')) return 6
  return MONTHS[w.slice(0, 3)] ?? 0
}

const DMY = /(?:^|[^\d])(\d{1,2})\s?[./-]\s?(\d{1,2})\s?[./-]\s?(\d{4}|\d{2})(?!\d)/g
const YMD = /(?:^|[^\d])(20\d{2})-(\d{2})-(\d{2})(?!\d)/g
const DMONY = /(?:^|[^\d])(\d{1,2})\.?\s+([A-Za-zÀ-ÿ]{3,10})\.?,?\s+(20\d{2}|\d{2})(?!\d)/g

/** Every valid date in a line (yyyy-mm-dd), in order of appearance by format. */
export function datesIn(line: string): string[] {
  const out: string[] = []
  const add = (y: number, m: number, d: number) => {
    if (y < 100) y += 2000
    if (y < 2015 || m < 1 || m > 12 || d < 1 || d > 31 || new Date(y, m - 1, d).getMonth() !== m - 1) return
    out.push(isoOf(y, m, d))
  }
  let m: RegExpExecArray | null
  YMD.lastIndex = 0
  while ((m = YMD.exec(line))) add(+m[1]!, +m[2]!, +m[3]!)
  DMY.lastIndex = 0
  while ((m = DMY.exec(line))) add(+m[3]!, +m[2]!, +m[1]!)
  const squeezed = line.replace(/(\d[./-]\d?)\s+(\d)/g, '$1$2').replace(/(\d)\s+([./-]\d)/g, '$1$2')
  if (squeezed !== line) {
    DMY.lastIndex = 0
    while ((m = DMY.exec(squeezed))) add(+m[3]!, +m[2]!, +m[1]!)
  }
  DMONY.lastIndex = 0
  while ((m = DMONY.exec(line))) {
    const mo = monthNumber(m[2]!)
    if (mo) add(+m[3]!, mo, +m[1]!)
  }
  return [...new Set(out)]
}

/* ---- totals ---- */

const TOTAL_STRONG =
  /(totale\s*(fattura|documento|da\s*pagare|generale|complessivo|iva\s*incl)|total\s*(a\s*payer|ttc|facture|general|invoice|amount|incl)|net\s*a\s*payer|montant\s*(total|a\s*payer|ttc|du)|rechnungsbetrag|gesamtbetrag|gesamtsumme|endbetrag|zahlbetrag|zu\s*zahlen|da\s*pagare|importo\s*(totale|dovuto|da\s*pagare)|amount\s*due|brutto|total\s*chf|totale\s*chf|chf\s*total|total\s*fr)/i
const TOTAL_WEAK = /\b(total[ei]?|totaal|summe|somme|betrag|importo|montant|ttc|a\s*pagare)\b/i
const NOT_TOTAL =
  /(sub\s*-?\s*total|zwischensumme|sous\s*-?\s*total|parzial|imponibile|netto|\bnet\b|\bht\b|hors\s*tax|mwst|\biva\b|\btva\b|\bvat\b|steuer|rabatt|sconto|remise|acconto|anzahlung|ruckgeld|resto|rendu|change|spese|porto|trasporto|fracht|%|pezzi|stuck|quantit|menge|colli)/i

/** The total of an invoice. `sure` = found next to a "total" word. */
export function findTotal(lines: string[]): { v: number | null; sure: boolean } {
  const hits: { score: number; i: number; v: number }[] = []
  lines.forEach((l, i) => {
    const f = fold(l)
    const score = TOTAL_STRONG.test(f) ? 3 : TOTAL_WEAK.test(f) && !NOT_TOTAL.test(f) ? 2 : 0
    if (!score) return
    const a = amountsNear(lines, i)
    if (a.length) hits.push({ score, i, v: Math.max(...a) })
  })
  if (hits.length) {
    const best = Math.max(...hits.map((h) => h.score))
    const top = hits.filter((h) => h.score === best).sort((a, b) => b.v - a.v || b.i - a.i)
    return { v: top[0]!.v, sure: true }
  }
  let v: number | null = null
  for (const l of lines) {
    if (/iban|tel|fax|uid|ch\d\d/i.test(l)) continue
    for (const n of amounts(l)) if (v === null || n > v) v = n
  }
  return { v, sure: false }
}

function netAndVat(lines: string[]) {
  let net: number | null = null
  let vat: number | null = null
  lines.forEach((l, i) => {
    const f = fold(l)
    if (/(imponibile|netto|\bnet\b|hors\s*tax|\bht\b|zwischensumme|subtotal)/.test(f) && !/iva\s*incl/.test(f)) {
      const a = amountsNear(lines, i)
      if (a.length && net === null) net = Math.max(...a)
    }
    if (/(\biva\b|mwst|\btva\b|\bvat\b|\bust\b)/.test(f) && !/(incl|inkl|comprise|compris)/.test(f)) {
      const a = amounts(l)
      if (a.length && vat === null) vat = a[a.length - 1]!
    }
  })
  return { net: net as number | null, vat: vat as number | null }
}

/* ---- till receipt (Z report) ---- */

const CASH = /(contant|cash|bargeld|barzahlung|\bbar\b|especes|liquid|comptant)/
const CARD = /(\bcart[ae]\b|\bkarte\b|\bcarte\b|card|visa|master|maestro|postfinance|post\s?card|debit|girocard|v\s?pay|amex|\bec\b|bancomat)/
const DAY_TOTAL = /(\btot\b|total[ei]?|summe|umsatz|tagesumsatz|tageslosung|incasso|chiusura|z-?\s?bon|gesamt|somme|ca\s*total)/
const NOT_DAY_TOTAL = /(sub\s*-?\s*total|parzial|iva|mwst|tva|resto|ruckgeld|rendu|change)/

export interface Receipt {
  totale: number | null
  contanti: number | null
  carta: number | null
  twint: number | null
}

export function parseReceipt(text: string): Receipt {
  const lines = textLines(text)
  const largest = (re: RegExp, not?: RegExp) => {
    let v: number | null = null
    lines.forEach((l, i) => {
      const f = fold(l)
      if (!re.test(f) || not?.test(f)) return
      for (const n of amountsNear(lines, i)) if (v === null || n > v) v = n
    })
    return v as number | null
  }
  let totale = largest(DAY_TOTAL, NOT_DAY_TOTAL)
  const contanti = largest(CASH, /(resto|ruckgeld|rendu|change)/)
  const twint = largest(/twint/)
  const carta = largest(CARD, /twint/)
  if (totale === null) {
    const sum = (contanti ?? 0) + (carta ?? 0) + (twint ?? 0)
    if (sum > 0) totale = Math.round(sum * 100) / 100
  }
  return { totale, contanti, carta, twint }
}

/* ---- invoice ---- */

const ISSUE_DATE =
  /(data\s*(fattura|documento|emissione|bolla|ordine)?|fattura\s*del|rechnungsdatum|rechnung\s*vom|datum|date(\s*de\s*facturation)?|facture\s*du|lieferdatum|ausstellungsdatum|invoice\s*date|del\b|vom\b|bolla\s*del|lieferschein\s*vom)/i
const DUE =
  /(scadenz|scade|pagabile|pagamento\s*entro|entro\s*il|da\s*pagare\s*entro|zahlbar|f[aä]llig|zahlungsziel|zahlungsfrist|zahlungsbedingung|payable|[eé]ch[eé]ance|[aà]\s*payer\s*avant|due\s*date|payment\s*due|valuta)/i
const N_DAYS = /(\d{1,3})\s*(giorni|gg\b|g\.|tage|tagen|jours|days|j\b)/i
const COMPANY =
  /\b(s\.?a\.?|ag|gmbh|sagl|s[aà]rl|s\.?r\.?l\.?|s\.?p\.?a\.?|snc|sas|ltd|inc|& ?co|cie|kg|ditta|panificio|macelleria|salumificio|cantina|molino|distribuzione|import|export|trading)\b/i
const NOT_NAME =
  /(fattura|rechnung|facture|invoice|bolla|lieferschein|scontrino|quittung|kassenbon|ricevuta|datum|data\b|date\b|n\.|nr\b|n°|tel|fax|www|@|http|via\b|strasse|str\.|rue\b|piazza|platz|cap\b|iban|mwst|iva|tva|uid|ch-?\d|pagina|seite|page|cliente|kunde|client|destinatario|spett)/i

interface Named {
  id: string
  nome: string
}

/** A known supplier named in the text, or the most company-like line near the top. */
function guessSupplier(lines: string[], suppliers: Named[]): { id: string; nome: string } {
  const all = words(lines.join(' '))
  for (const s of suppliers) {
    const w = words(s.nome).replace(/\b(esempio|beispiel|exemple|example|ejemplo)\b/g, '').trim()
    if (w.length >= 3 && all.includes(w)) return s
  }
  for (const s of suppliers) {
    const ws = words(s.nome)
      .split(' ')
      .filter((x) => x.length >= 5 && !/^(esempio|beispiel|exemple|example|ejemplo|fornitore|supermercato)$/.test(x))
    if (ws.length && ws.every((x) => all.includes(x))) return s
  }
  const isWord = (x: string) => /^[A-Za-zÀ-ÿ&.'’-]{3,}$/.test(x) || COMPANY.test(x)
  let best: string | null = null
  let score = -9
  lines.slice(0, 14).forEach((l, i) => {
    if (NOT_NAME.test(l) || (l.match(/\d/g) ?? []).length > 3) return
    const parts = l.split(' ')
    const good = parts.filter(isWord).length
    if (!good) return
    const s = good - 1.5 * (parts.length - good) + (COMPANY.test(l) ? 3 : 0) + (l === l.toUpperCase() ? 0.5 : 0) - i * 0.05
    if (s > score) {
      score = s
      best = l
    }
  })
  let nome = ''
  if (best && score > 0) {
    const parts = (best as string).replace(/[^A-Za-zÀ-ÿ0-9 &.'’-]/g, ' ').replace(/\s+/g, ' ').trim().split(' ')
    while (parts.length && !isWord(parts[0]!)) parts.shift()
    while (parts.length && !isWord(parts[parts.length - 1]!)) parts.pop()
    nome = parts.join(' ').replace(/^[\s.-]+|[\s.-]+$/g, '').slice(0, 40)
  }
  return { id: '', nome: nome.length >= 4 ? nome : '' }
}

export interface PriceHit {
  prodottoId: string
  nome: string
  unita: string
  prezzo: number
  riga: string
}

export interface Invoice {
  totale: number | null
  sure: boolean
  data: string | null
  scadenza: string | null
  fornitoreId: string
  fornitoreNome: string
  numero: string
  pagamento: 'contanti' | 'fattura' | 'carta'
  prezzi: PriceHit[]
}

export function parseInvoice(
  text: string,
  ctx: { today: string; fornitori?: Named[]; prodotti?: (Named & { unita: string })[] },
): Invoice {
  const lines = textLines(text)
  const tot = findTotal(lines)
  const nv = netAndVat(lines)
  let sure = tot.sure
  if (tot.v !== null && nv.net !== null && nv.vat !== null) {
    if (Math.abs(nv.net + nv.vat - tot.v) < 0.06) sure = true
    else if (!tot.sure) {
      const v = Math.round((nv.net + nv.vat) * 100) / 100
      if (v > 0) {
        tot.v = v
        sure = true
      }
    }
  }

  const latest = addDays(ctx.today, 2)
  const plausible = (x: string) => x >= '2015-01-01' && x <= latest
  const dueLines = new Set<number>()
  lines.forEach((l, i) => DUE.test(fold(l)) && dueLines.add(i))

  let data: string | null = null
  for (let i = 0; i < lines.length && !data; i++) {
    if (dueLines.has(i) || !ISSUE_DATE.test(fold(lines[i]!))) continue
    const ds = datesIn(lines[i]!)
      .concat(i + 1 < lines.length && !dueLines.has(i + 1) ? datesIn(lines[i + 1]!) : [])
      .filter(plausible)
    if (ds.length) data = ds[0]!
  }
  for (let i = 0; i < lines.length && !data; i++) {
    if (dueLines.has(i)) continue
    const ds = datesIn(lines[i]!).filter(plausible)
    if (ds.length) data = ds[0]!
  }

  let scadenza: string | null = null
  for (const i of dueLines) {
    const ds = datesIn(lines[i]!)
      .concat(i + 1 < lines.length ? datesIn(lines[i + 1]!) : [])
      .filter((x) => x >= '2015-01-01' && (!data || x >= data))
    if (ds.length) {
      scadenza = ds[0]!
      break
    }
    const m = `${lines[i]} ${lines[i + 1] ?? ''}`.match(N_DAYS)
    if (m && data) {
      scadenza = addDays(data, Number(m[1]))
      break
    }
  }
  if (!scadenza && data) {
    for (const l of lines) {
      if (!/(pagamento|zahlung|paiement|payment|payable|termini|condizioni|zahlbar|netto)/i.test(fold(l))) continue
      const m = l.match(N_DAYS)
      if (m) {
        scadenza = addDays(data, Number(m[1]))
        break
      }
    }
  }
  if (!scadenza && data) {
    const m = lines
      .join(' ')
      .match(/(?:netto|net|zahlbar\s*(?:innert|binnen)?|payable\s*(?:a|à)?|pagamento\s*a|entro)\s*(\d{1,3})\s*(giorni|gg|tage|tagen|jours|days)/i)
    if (m) scadenza = addDays(data, Number(m[1]))
  }

  const sup = guessSupplier(lines, ctx.fornitori ?? [])
  let numero = ''
  // Within one line only, and the first candidate that has a digit.
  for (const m of lines.join('\n').matchAll(
    /\b(?:fattura|rechnung|facture|invoice|bolla|lieferschein|ricevuta|quittung|n\.|nr\.?|no\.?|n°)[ \t]*(?:n\.|nr\.?|no\.?|n°)?[ \t]*[:#]?[ \t]*([A-Z0-9][A-Z0-9\-/.]{2,})/gi,
  )) {
    if (/\d/.test(m[1]!)) {
      numero = m[1]!.replace(/[.\-/]+$/, '')
      break
    }
  }

  const f = fold(text)
  let pagamento: Invoice['pagamento'] = 'contanti'
  if (scadenza || /(iban|qr-?\s?zahlteil|einzahlungsschein|zahlteil|zahlschein|sezione\s*pagamento|section\s*paiement|bonifico|virement|uberweisung)/.test(f))
    pagamento = 'fattura'
  else if (/(twint|visa|mastercard|maestro|postfinance|carta|karte|carte\b|debit)/.test(f)) pagamento = 'carta'

  const prezzi: PriceHit[] = []
  for (const p of ctx.prodotti ?? []) {
    const w = words(p.nome)
    const first = w.split(' ')[0]!
    const full = w.length >= 4 ? w : ''
    const i = lines.findIndex((l) => {
      const lw = words(l)
      return (full && lw.includes(full)) || (first.length >= 5 && lw.includes(first))
    })
    if (i < 0) continue
    let a = amounts(lines[i]!)
    if (!a.length && i + 1 < lines.length) a = amounts(lines[i + 1]!)
    // "qty  unit price  line total": the unit price is the one before last.
    if (a.length) prezzi.push({ prodottoId: p.id, nome: p.nome, unita: p.unita, prezzo: a.length >= 3 ? a[a.length - 2]! : a[0]!, riga: lines[i]!.slice(0, 70) })
  }

  return { totale: tot.v, sure, data, scadenza, fornitoreId: sup.id, fornitoreNome: sup.id ? '' : sup.nome, numero, pagamento, prezzi }
}

/** Has the text a clear total (used to decide whether to retry the reading)? */
export const looksReadable = (text: string) => findTotal(textLines(text)).sure || amounts(text).length >= 3
