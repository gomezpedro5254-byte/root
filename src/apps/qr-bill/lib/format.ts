import type { DocLang } from '../types'

function group(intPart: string, sep: string): string {
  return intPart.replace(/\B(?=(\d{3})+(?!\d))/g, sep)
}

/** Swiss business format: 1'234.50 */
export function formatMoney(n: number): string {
  const sign = n < 0 ? '-' : ''
  const [i, d] = Math.abs(n).toFixed(2).split('.')
  return `${sign}${group(i!, "'")}.${d}`
}

/** Payment part format (spec): space as thousands separator, 1 234.50 */
export function formatSlipAmount(n: number): string {
  const [i, d] = Math.abs(n).toFixed(2).split('.')
  return `${group(i!, ' ')}.${d}`
}

export function formatQuantity(n: number): string {
  if (!Number.isFinite(n)) return '0'
  return Number.isInteger(n) ? String(n) : String(Math.round(n * 1000) / 1000)
}

export function formatRate(rate: number): string {
  return `${rate.toFixed(1)}%`
}

/** dd.mm.yyyy — the Swiss date format, independent of language. */
export function formatDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  return `${m[3]}.${m[2]}.${m[1]}`
}

export function addDays(iso: string, days: number): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso)
  if (!m) return iso
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])))
  d.setUTCDate(d.getUTCDate() + (Number.isFinite(days) ? days : 0))
  return d.toISOString().slice(0, 10)
}

export function todayIso(): string {
  const d = new Date()
  const off = d.getTimezoneOffset() * 60_000
  return new Date(d.getTime() - off).toISOString().slice(0, 10)
}

export function fileSafe(s: string): string {
  return s.replace(/[^A-Za-z0-9._-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60) || 'documento'
}

export type { DocLang }
