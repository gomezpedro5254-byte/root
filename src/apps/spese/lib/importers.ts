import { all, child, parseXml, textOf, type XmlNode } from './xml'
import { parseCents } from './money'
import { parseDate } from './dates'

/** One line of a bank statement, before it gets a category. */
export interface RawEntry {
  date: string
  cents: number
  text: string
}

export interface ImportResult {
  entries: RawEntry[]
  /** Lines left out: other currency, pending, unreadable. */
  skipped: number
}

export const MAX_STATEMENT_BYTES = 20 * 1024 * 1024
const clean = (s: string) => s.replace(/\s+/g, ' ').trim()

/* ------------------------------------------------------------ camt.053 / camt.054 */

/**
 * ISO 20022 statements (camt.053 account statement, camt.054 notification), which
 * every Swiss bank offers in e-banking. One entry per <Ntry>; only booked CHF entries.
 * Throws 'bad-file'.
 */
export function parseCamt(xml: string): ImportResult {
  let doc: XmlNode
  try {
    doc = parseXml(xml)
  } catch {
    throw new Error('bad-file')
  }
  const docNode = child(doc, 'Document')
  if (!docNode || !(child(docNode, 'BkToCstmrStmt') || child(docNode, 'BkToCstmrDbtCdtNtfctn') || child(docNode, 'BkToCstmrAcctRpt'))) throw new Error('bad-file')
  const entries: RawEntry[] = []
  let skipped = 0
  for (const n of all(docNode, 'Ntry')) {
    const amt = child(n, 'Amt')
    const status = textOf(n, 'Sts', 'Cd') || textOf(n, 'Sts')
    const date = parseDate(textOf(n, 'BookgDt', 'Dt') || textOf(n, 'BookgDt', 'DtTm') || textOf(n, 'ValDt', 'Dt') || textOf(n, 'ValDt', 'DtTm'))
    const value = amt ? parseCents(amt.text) : null
    if (!amt || (amt.attrs.Ccy && amt.attrs.Ccy !== 'CHF') || (status && status !== 'BOOK') || !date || value === null) {
      skipped++
      continue
    }
    const debit = textOf(n, 'CdtDbtInd') === 'DBIT'
    const tx = child(n, 'NtryDtls', 'TxDtls')
    const party = debit ? textOf(tx, 'RltdPties', 'Cdtr', 'Nm') || textOf(tx, 'RltdPties', 'Cdtr', 'Pty', 'Nm') : textOf(tx, 'RltdPties', 'Dbtr', 'Nm') || textOf(tx, 'RltdPties', 'Dbtr', 'Pty', 'Nm')
    const parts = [party, ...(tx ? all(tx, 'Ustrd').map((u) => u.text) : []), textOf(n, 'AddtlNtryInf')]
    const text = clean([...new Set(parts.map(clean).filter(Boolean))].join(' · ')).slice(0, 200)
    entries.push({ date, cents: debit ? -Math.abs(value) : Math.abs(value), text })
  }
  return { entries, skipped }
}

/* ------------------------------------------------------------ CSV */

/** Splits CSV text (quotes, doubled quotes, newlines inside quotes). */
export function parseCsv(text: string, delim: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let q = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]!
    if (q) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          cell += '"'
          i++
        } else q = false
      } else cell += ch
    } else if (ch === '"') q = true
    else if (ch === delim) {
      row.push(cell)
      cell = ''
    } else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else cell += ch
    if (rows.length > 50_000) break
  }
  if (cell || row.length) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((r) => r.some((c) => c.trim()))
}

export function detectDelimiter(text: string): string {
  const sample = text.split(/\r?\n/).slice(0, 40).join('\n')
  const count = (d: string) => sample.split(d).length
  return [';', ',', '\t'].sort((a, b) => count(b) - count(a))[0]!
}

export interface CsvMapping {
  header: number
  date: number
  text: number
  /** A single signed amount column… */
  amount: number
  /** …or separate debit / credit columns (−1 = not used). */
  debit: number
  credit: number
}

const KEYS = {
  date: /^(buchungsdatum|booking date|booked at|data contabile|date comptable|datum|date|data|abschlussdatum|transaction date)$/i,
  text: /(buchungstext|avisierungstext|beschreibung|description|descrizione|testo|libell|text|mitteilung|details|empf|beneficiar|motivo)/i,
  amount: /^(betrag|amount|importo|montant|credit\/debit amount|betrag chf|amount chf|importo chf)$/i,
  debit: /(belastung|lastschrift|debit|addebito|débit|uscit|ausgang)/i,
  credit: /(gutschrift|credit|accredito|crédit|entrat|eingang)/i,
}

/** Finds the header line (banks put account details above it) and guesses the columns. */
export function guessMapping(rows: string[][]): CsvMapping | null {
  let best: CsvMapping | null = null
  let bestScore = 0
  for (let h = 0; h < Math.min(rows.length, 40); h++) {
    const cells = rows[h]!.map((c) => c.trim().replace(/\s+/g, ' '))
    const find = (re: RegExp, not: number[] = []) => cells.findIndex((c, i) => !not.includes(i) && re.test(c))
    const date = find(KEYS.date)
    if (date < 0) continue
    const amount = find(KEYS.amount, [date])
    const debit = amount < 0 ? find(KEYS.debit, [date]) : -1
    const credit = amount < 0 ? find(KEYS.credit, [date, debit]) : -1
    const text = find(KEYS.text, [date, amount, debit, credit])
    const score = 1 + (amount >= 0 || (debit >= 0 && credit >= 0) ? 2 : 0) + (text >= 0 ? 1 : 0)
    if (score > bestScore) {
      bestScore = score
      best = { header: h, date, text, amount, debit, credit }
    }
  }
  return best && bestScore >= 3 ? best : null
}

export function applyMapping(rows: string[][], m: CsvMapping): ImportResult {
  const entries: RawEntry[] = []
  let skipped = 0
  for (const r of rows.slice(m.header + 1)) {
    const date = parseDate(r[m.date] ?? '')
    let cents: number | null = null
    if (m.amount >= 0) cents = parseCents(r[m.amount] ?? '')
    else {
      const d = parseCents(r[m.debit] ?? '')
      const c = parseCents(r[m.credit] ?? '')
      if (d !== null && d !== 0) cents = -Math.abs(d)
      else if (c !== null) cents = Math.abs(c)
    }
    if (!date || cents === null || cents === 0) {
      skipped++
      continue
    }
    entries.push({ date, cents, text: clean(m.text >= 0 ? (r[m.text] ?? '') : '').slice(0, 200) })
  }
  return { entries, skipped }
}
