/** Local calendar dates as yyyy-mm-dd strings (no time zones involved). */

const pad = (n: number) => String(n).padStart(2, '0')
export const iso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export const parseIso = (s: string) => {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y!, m! - 1, d!)
}
export const addDays = (s: string, n: number) => {
  const d = parseIso(s)
  d.setDate(d.getDate() + n)
  return iso(d)
}
export const daysBetween = (a: string, b: string) => Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 864e5)
export const weekday = (s: string) => parseIso(s).getDay()
/** Monday of the week of `s`. */
export const weekStart = (s: string) => addDays(s, -((weekday(s) + 6) % 7))
export const monthOf = (s: string) => s.slice(0, 7)
export const addMonths = (m: string, n: number) => {
  const [y, mo] = m.split('-').map(Number)
  const d = new Date(y!, mo! - 1 + n, 1)
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}`
}
export const daysInMonth = (m: string) => {
  const [y, mo] = m.split('-').map(Number)
  return new Date(y!, mo!, 0).getDate()
}
export const isIsoDate = (s: unknown): s is string =>
  typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && iso(parseIso(s)) === s
