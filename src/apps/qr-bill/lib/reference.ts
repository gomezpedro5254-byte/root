import { lettersToDigits, mod97 } from './iban'

/**
 * Payment references:
 *  - QRR: 27-digit QR reference (only with a QR-IBAN), modulo 10 recursive check digit.
 *  - SCOR: ISO 11649 Creditor Reference "RFxx…" (only with a normal IBAN).
 */

const MOD10_TABLE = [0, 9, 4, 6, 8, 2, 7, 1, 3, 5] as const

export function mod10Recursive(digits: string): number {
  let carry = 0
  for (const ch of digits) {
    carry = MOD10_TABLE[(carry + Number(ch)) % 10]!
  }
  return (10 - carry) % 10
}

export function normalizeReference(input: string): string {
  return input.replace(/\s+/g, '').toUpperCase()
}

export function isValidQrReference(ref: string): boolean {
  const s = normalizeReference(ref)
  if (!/^\d{27}$/.test(s)) return false
  if (/^0+$/.test(s)) return false
  return mod10Recursive(s.slice(0, 26)) === Number(s[26])
}

/**
 * Builds a QR reference from any seed (e.g. customer number + invoice number).
 * Only digits are kept; the last 26 are used, left-padded with zeros.
 */
export function makeQrReference(seed: string): string {
  let digits = seed.replace(/\D/g, '')
  if (digits.length === 0) digits = '1'
  digits = digits.slice(-26).padStart(26, '0')
  return digits + String(mod10Recursive(digits))
}

/** "21 00000 00003 13947 14300 09017" */
export function formatQrReference(ref: string): string {
  const s = normalizeReference(ref)
  return (s.slice(0, 2) + ' ' + s.slice(2).replace(/(.{5})/g, '$1 ')).trim()
}

export function isValidScor(ref: string): boolean {
  const s = normalizeReference(ref)
  if (!/^RF\d{2}[A-Z0-9]{1,21}$/.test(s)) return false
  return mod97(lettersToDigits(s.slice(4) + s.slice(0, 4))) === 1
}

export function makeScor(seed: string): string {
  let body = seed.toUpperCase().replace(/[^A-Z0-9]/g, '')
  if (body.length === 0) body = '1'
  body = body.slice(-21)
  const check = 98 - mod97(lettersToDigits(body + 'RF00'))
  return 'RF' + String(check).padStart(2, '0') + body
}

export function formatScor(ref: string): string {
  return normalizeReference(ref).replace(/(.{4})/g, '$1 ').trim()
}
