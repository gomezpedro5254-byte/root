/** Calendar arithmetic on "yyyy-mm-dd" strings (no time zones involved). */

const pad = (n: number) => String(n).padStart(2, '0')
const parse = (iso: string): [number, number, number] => {
  const [y, m, d] = iso.split('-').map(Number)
  return [y!, m!, d!]
}
const make = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`

export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate()
export const isIso = (v: unknown): v is string => {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false
  const [y, m, d] = parse(v)
  return y >= 1900 && y <= 2200 && m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m)
}
export const isMonthDay = (v: unknown): v is string => typeof v === 'string' && /^\d{2}-\d{2}$/.test(v) && isIso(`2024-${v}`)

export const isMonthEnd = (iso: string) => {
  const [y, m, d] = parse(iso)
  return d === daysInMonth(y, m)
}
export const monthEnd = (iso: string) => {
  const [y, m] = parse(iso)
  return make(y, m, daysInMonth(y, m))
}

/**
 * Moves by whole months. A month's last day stays a month's last day
 * (30.09 − 3 months = 30.06; 31.12 − 1 month = 30.11), as notice periods are counted.
 */
export function addMonths(iso: string, n: number): string {
  const [y, m, d] = parse(iso)
  const total = y * 12 + (m - 1) + n
  const ny = Math.floor(total / 12)
  const nm = (total % 12) + 1
  const last = daysInMonth(ny, nm)
  return make(ny, nm, isMonthEnd(iso) ? last : Math.min(d, last))
}

export function addDays(iso: string, n: number): string {
  const [y, m, d] = parse(iso)
  const t = new Date(Date.UTC(y, m - 1, d + n))
  return make(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate())
}

export function daysBetween(from: string, to: string): number {
  const [a, b, c] = parse(from)
  const [x, y, z] = parse(to)
  return Math.round((Date.UTC(x, y - 1, z) - Date.UTC(a, b - 1, c)) / 86_400_000)
}

/** "MM-DD" in a given year; 29 February falls back to the 28th. */
export function onYear(md: string, year: number): string {
  const [m, d] = md.split('-').map(Number)
  return make(year, m!, Math.min(d!, daysInMonth(year, m!)))
}

/** Swiss style: 31.12.2026 */
export const swiss = (iso: string) => iso.split('-').reverse().join('.')
