import { zipStored } from '@root/zip'
import type { Bill, Person } from '../types'
import { byDate } from './calc'

export interface CsvLabels {
  date: string
  person: string
  provider: string
  amount: string
  kind: string
  kinds: Record<Bill['kind'], string>
  share: string
  paid: string
  sent: string
  reimbursed: string
  note: string
  yes: string
  no: string
}

const cell = (v: string) => (/[";\n\r]/.test(v) ? `"${v.replace(/"/g, '""')}"` : v)
// Spreadsheets would run text starting with = + - @ as formulas.
const safe = (v: string) => cell(/^[=+\-@\t\r]/.test(v) ? `'${v}` : v)

/** Semicolon CSV with BOM: opens correctly in Excel with Swiss / European settings. */
export function billsCsv(bills: Bill[], people: Person[], shares: Map<string, number>, l: CsvLabels): string {
  const name = (id: string) => people.find((p) => p.id === id)?.name ?? ''
  const head = [l.date, l.person, l.provider, l.amount, l.kind, l.share, l.paid, l.sent, l.reimbursed, l.note]
  const rows = byDate(bills).map((b) => [
    b.date,
    safe(name(b.personId)),
    safe(b.provider),
    b.amount.toFixed(2),
    l.kinds[b.kind],
    b.kind === 'out' ? b.amount.toFixed(2) : (shares.get(b.id) ?? 0).toFixed(2),
    b.paid ? l.yes : l.no,
    b.kind === 'garant' ? (b.sent ? l.yes : l.no) : '',
    b.reimbursed === null ? '' : b.reimbursed.toFixed(2),
    safe(b.note.replace(/\s+/g, ' ')),
  ])
  return '﻿' + [head.map(cell), ...rows].map((r) => r.join(';')).join('\r\n') + '\r\n'
}

function slug(s: string): string {
  return (
    s
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 40) || 'fattura'
  )
}

/** "2026-03-04_Laura_Dr-Rossi_120.50_1.pdf" */
export function attachmentName(b: Bill, person: string, index: number, original: string): string {
  const ext = /\.([A-Za-z0-9]{1,5})$/.exec(original)?.[1]?.toLowerCase() ?? 'bin'
  return `${b.date}_${slug(person)}_${slug(b.provider)}_${b.amount.toFixed(2)}${index ? `_${index + 1}` : ''}.${ext}`
}

/** ZIP with the CSV and every attachment, for the tax return or an accountant. */
export async function archiveZip(
  csvName: string,
  csv: string,
  bills: Bill[],
  people: Person[],
  load: (id: string) => Promise<Blob | undefined>,
): Promise<Uint8Array<ArrayBuffer>> {
  const files: Array<[string, Uint8Array]> = [[csvName, new TextEncoder().encode(csv)]]
  const used = new Set<string>()
  for (const b of byDate(bills)) {
    const person = people.find((p) => p.id === b.personId)?.name ?? ''
    for (const [i, f] of b.files.entries()) {
      const blob = await load(f.id)
      if (!blob) continue
      let name = attachmentName(b, person, i, f.name)
      while (used.has(name)) name = name.replace(/(\.[a-z0-9]+)$/, '-x$1')
      used.add(name)
      files.push([`fatture/${name}`, new Uint8Array(await blob.arrayBuffer())])
    }
  }
  return zipStored(files)
}
