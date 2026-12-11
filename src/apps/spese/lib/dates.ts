const pad = (n: number) => String(n).padStart(2, '0')

function valid(y: number, m: number, d: number): string | null {
  if (y < 1990 || y > 2200 || m < 1 || m > 12 || d < 1) return null
  const last = new Date(Date.UTC(y, m, 0)).getUTCDate()
  return d <= last ? `${y}-${pad(m)}-${pad(d)}` : null
}

/** Dates as banks export them: 31.12.2026, 31.12.26, 2026-12-31, 31/12/2026, with or without a time. */
export function parseDate(raw: string): string | null {
  const s = raw.trim()
  let m = /^(\d{4})-(\d{1,2})-(\d{1,2})(?:[T\s].*)?$/.exec(s)
  if (m) return valid(+m[1]!, +m[2]!, +m[3]!)
  m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{2}|\d{4})(?:\s.*)?$/.exec(s)
  if (m) {
    const y = m[3]!.length === 2 ? 2000 + +m[3]! : +m[3]!
    return valid(y, +m[2]!, +m[1]!)
  }
  return null
}

export const monthOf = (iso: string) => iso.slice(0, 7)
export function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number)
  const t = y! * 12 + (m! - 1) + n
  return `${Math.floor(t / 12)}-${pad((t % 12) + 1)}`
}
export const swiss = (iso: string) => iso.split('-').reverse().join('.')
