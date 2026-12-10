/** Dates as yyyy-mm-dd (local), times as HH:MM on a 30-minute grid from 06:00 to 22:00. */

const pad = (n: number) => String(n).padStart(2, '0')

export const isIsoDate = (v: unknown): v is string => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v)
export const isTime = (v: unknown): v is string => typeof v === 'string' && /^\d{2}:\d{2}$/.test(v)

export function parseIso(s: string): Date {
  const [y, m, d] = s.split('-').map(Number)
  return new Date(y ?? 1970, (m ?? 1) - 1, d ?? 1)
}
export const toIso = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
export function addDays(s: string, n: number): string {
  const d = parseIso(s)
  d.setDate(d.getDate() + n)
  return toIso(d)
}
export const weekday = (s: string) => parseIso(s).getDay()
export const daysBetween = (a: string, b: string) => Math.round((parseIso(b).getTime() - parseIso(a).getTime()) / 864e5)

export const toMin = (t: string) => {
  const [h, m] = t.split(':').map(Number)
  return (h ?? 0) * 60 + (m ?? 0)
}
export const toTime = (m: number) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`

export const FIRST = 6 * 60
export const LAST = 22 * 60
/** The only times the interface offers: every half hour from 06:00 to 22:00. */
export const TIMES: string[] = []
for (let m = FIRST; m <= LAST; m += 30) TIMES.push(toTime(m))

/** Snaps any time to the 30-minute grid. */
export function snap(t: string): string {
  const m = Math.round(toMin(isTime(t) ? t : '08:00') / 30) * 30
  return toTime(Math.max(FIRST, Math.min(LAST, m)))
}

/** Next half hour after a given minute of the day (for default times). */
export const nextSlot = (nowMin: number) => toTime(Math.max(FIRST, Math.min(LAST, Math.ceil((nowMin + 1) / 30) * 30)))

/** Monday-first order for day pickers. */
export const WEEK = [1, 2, 3, 4, 5, 6, 0] as const

export function fmtMins(m: number): string {
  const a = Math.abs(Math.round(m))
  const h = Math.floor(a / 60)
  const r = a % 60
  const s = !h ? `${r} min` : `${h} h${r ? ` ${r} min` : ''}`
  return m < 0 ? `−${s}` : s
}
