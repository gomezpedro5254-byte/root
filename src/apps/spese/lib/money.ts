/**
 * Swiss amounts as people and banks write them: 1'234.50, 1 234.50, 1234,50,
 * 1.234,50, -12.00, 12.00-, −12. Returns centimes, or null.
 */
export function parseCents(raw: string): number | null {
  let s = raw.trim().replace(/[−–]/g, '-').replace(/^CHF\s*/i, '').replace(/\s*CHF$/i, '')
  if (!s) return null
  let neg = false
  if (s.endsWith('-')) {
    neg = true
    s = s.slice(0, -1)
  }
  if (s.startsWith('-')) {
    neg = !neg
    s = s.slice(1)
  } else if (s.startsWith('+')) s = s.slice(1)
  s = s.replace(/['’\s  ]/g, '')
  if (!/^[\d.,]+$/.test(s)) return null
  const lastDot = s.lastIndexOf('.')
  const lastComma = s.lastIndexOf(',')
  const sep = Math.max(lastDot, lastComma)
  let int = s
  let frac = ''
  // The last separator is decimal when 1 or 2 digits follow it; otherwise it groups thousands.
  if (sep >= 0 && s.length - sep - 1 <= 2) {
    int = s.slice(0, sep)
    frac = s.slice(sep + 1)
  }
  // Thousands groups: one kind of separator, not the decimal one, groups of three digits.
  const groupSeps = new Set(int.replace(/\d/g, ''))
  if (groupSeps.size > 1) return null
  if (groupSeps.size === 1) {
    const g = [...groupSeps][0]!
    if ((frac && g === s[sep]) || !new RegExp(`^\\d{1,3}(\\${g}\\d{3})+$`).test(int)) return null
  }
  int = int.replace(/[.,]/g, '')
  if (!/^\d*$/.test(int) || !/^\d{0,2}$/.test(frac) || (!int && !frac)) return null
  const cents = Number(int || '0') * 100 + Number(frac.padEnd(2, '0') || '0')
  if (!Number.isSafeInteger(cents) || cents > 1e11) return null
  return neg ? -cents : cents
}

/** 1234.5 → "1'234.50" (Swiss style). */
export function chf(cents: number): string {
  const neg = cents < 0
  const abs = Math.abs(Math.round(cents))
  const int = String(Math.floor(abs / 100)).replace(/\B(?=(\d{3})+(?!\d))/g, '’')
  return `${neg ? '−' : ''}${int}.${String(abs % 100).padStart(2, '0')}`
}
