/**
 * Character set rules.
 *
 * Swiss QR-Bill (Implementation Guidelines v2.3, §4.1.1) allows a restricted
 * Latin set. Anything else is transliterated (accents stripped) or dropped,
 * so the QR code is always accepted by bank apps.
 */

function isAllowedQrCodePoint(cp: number): boolean {
  return (
    (cp >= 0x20 && cp <= 0x7e) || // Basic Latin
    (cp >= 0xa0 && cp <= 0xff) || // Latin-1 Supplement
    (cp >= 0x100 && cp <= 0x17f) || // Latin Extended-A
    (cp >= 0x218 && cp <= 0x21b) || // Ș ș Ț ț
    cp === 0x20ac // €
  )
}

function transliterate(ch: string, allowed: (cp: number) => boolean, fallback: string): string {
  const cp = ch.codePointAt(0)!
  if (allowed(cp)) return ch
  const stripped = ch.normalize('NFD').replace(/[̀-ͯ]/g, '')
  if (stripped.length > 0 && [...stripped].every((c) => allowed(c.codePointAt(0)!))) return stripped
  if (/[‘’‚′]/.test(ch)) return "'"
  if (/[“”„″]/.test(ch)) return '"'
  if (/[–—−]/.test(ch)) return '-'
  return fallback
}

/** Single-line field safe for the QR payload (no CR/LF, collapsed spaces, trimmed). */
export function toQrText(input: string, maxLength: number): string {
  const s = [...input.normalize('NFC').replace(/[\r\n\t]+/g, ' ')]
    .map((ch) => transliterate(ch, isAllowedQrCodePoint, ''))
    .join('')
    .replace(/ {2,}/g, ' ')
    .trim()
  return [...s].slice(0, maxLength).join('')
}
