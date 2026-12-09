/**
 * IBAN utilities for Swiss / Liechtenstein accounts (ISO 13616).
 */

export function normalizeIban(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase()
}

/** Computes `numeric string mod 97` in chunks (no BigInt needed). */
export function mod97(numeric: string): number {
  let remainder = 0
  for (let i = 0; i < numeric.length; i += 7) {
    remainder = Number(String(remainder) + numeric.slice(i, i + 7)) % 97
  }
  return remainder
}

/** Converts letters to numbers (A=10 … Z=35) as required by ISO 7064. */
export function lettersToDigits(s: string): string {
  let out = ''
  for (const ch of s) {
    const code = ch.charCodeAt(0)
    out += code >= 65 && code <= 90 ? String(code - 55) : ch
  }
  return out
}

export function hasValidIbanChecksum(iban: string): boolean {
  const s = normalizeIban(iban)
  if (!/^[A-Z]{2}\d{2}[A-Z0-9]{1,30}$/.test(s)) return false
  const rearranged = s.slice(4) + s.slice(0, 4)
  return mod97(lettersToDigits(rearranged)) === 1
}

/** CH / LI IBAN: 21 chars, 5-digit bank id (IID) + 12 alphanumeric account chars. */
export function isSwissIban(iban: string): boolean {
  const s = normalizeIban(iban)
  return /^(CH|LI)\d{2}\d{5}[A-Z0-9]{12}$/.test(s) && hasValidIbanChecksum(s)
}

/** A QR-IBAN has an IID (positions 5–9) in the range 30000–31999. */
export function isQrIban(iban: string): boolean {
  const s = normalizeIban(iban)
  if (!isSwissIban(s)) return false
  const iid = Number(s.slice(4, 9))
  return iid >= 30000 && iid <= 31999
}

/** Groups of 4 characters, as printed on the payment part. */
export function formatIban(iban: string): string {
  return normalizeIban(iban).replace(/(.{4})/g, '$1 ').trim()
}
