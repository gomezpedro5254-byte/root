import type { UiLang } from '@root/i18n'
import { parseIso } from './dates'

const LOCALE: Record<UiLang, string> = { it: 'it-CH', de: 'de-CH', fr: 'fr-CH', en: 'en-GB', es: 'es-ES' }

const money = new Intl.NumberFormat('de-CH', { style: 'currency', currency: 'CHF' })
/** CHF 1’234.50 */
export const chf = (n: number) => money.format(Number.isFinite(n) ? n : 0)
/** 1’234.50 without the currency (inputs, lists). */
export const amount = (n: number) => chf(n).replace(/^CHF\s*/, '')

const cache = new Map<string, Intl.DateTimeFormat>()
const fmt = (lang: UiLang, o: Intl.DateTimeFormatOptions) => {
  const k = lang + JSON.stringify(o)
  let f = cache.get(k)
  if (!f) cache.set(k, (f = new Intl.DateTimeFormat(LOCALE[lang], o)))
  return f
}
const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** "Giovedì 10 dicembre" */
export const dayLong = (d: string, lang: UiLang) => cap(fmt(lang, { weekday: 'long', day: 'numeric', month: 'long' }).format(parseIso(d)))
/** "Gio 10" */
export const dayShort = (d: string, lang: UiLang) => {
  const x = parseIso(d)
  return `${cap(fmt(lang, { weekday: 'short' }).format(x).replace('.', ''))} ${x.getDate()}`
}
/** "Dicembre 2026" */
export const monthLabel = (m: string, lang: UiLang) => cap(fmt(lang, { month: 'long', year: 'numeric' }).format(parseIso(`${m}-01`)))
/** 0 = Sunday. "Lunedì" / "Lun" */
export const weekdayName = (n: number, lang: UiLang, short = false) =>
  cap(fmt(lang, { weekday: short ? 'short' : 'long' }).format(new Date(2026, 1, 1 + n)).replace('.', '')) // 1 Feb 2026 is a Sunday
/** "Lun 7 – Dom 13 dicembre" */
export const weekRange = (start: string, end: string, lang: UiLang) =>
  `${dayShort(start, lang)} – ${dayShort(end, lang)} ${fmt(lang, { month: 'long' }).format(parseIso(end))}`

export const pct = (n: number) => `${Math.round(n)}%`
export const signedPct = (n: number) => `${n >= 0 ? '+' : ''}${Math.round(n)}%`

/** Accepts "12.50", "12,50", "1'234.50", "CHF 9". NaN if not a number. */
export function parseMoney(s: string): number {
  const t = String(s ?? '')
    .replace(/chf|fr\.?/gi, '')
    .replace(/[’'\s]/g, '')
    .replace(',', '.')
  if (!t) return 0
  return /^\d*\.?\d*$/.test(t) ? Number(t) : NaN
}
export const toInput = (n: number | undefined | null) => (n ? String(Math.round(n * 100) / 100) : '')
