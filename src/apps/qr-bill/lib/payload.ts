import type { Address, QrBillData } from '../types'
import { toQrText } from './charset'
import { normalizeIban } from './iban'
import { normalizeReference } from './reference'

/** Field length limits from the Swiss Payment Standards. */
export const LIMITS = {
  name: 70,
  street: 70,
  buildingNumber: 16,
  postalCode: 16,
  town: 35,
  message: 140,
} as const

function addressLines(a: Address | null): string[] {
  if (!a || a.name.trim() === '') return ['', '', '', '', '', '', '']
  return [
    'S',
    toQrText(a.name, LIMITS.name),
    toQrText(a.street, LIMITS.street),
    toQrText(a.buildingNumber, LIMITS.buildingNumber),
    toQrText(a.postalCode, LIMITS.postalCode),
    toQrText(a.town, LIMITS.town),
    a.country.trim().toUpperCase().slice(0, 2),
  ]
}

export function formatAmountForQr(amount: number | null): string {
  if (amount === null || !Number.isFinite(amount) || amount <= 0) return ''
  return amount.toFixed(2)
}

/**
 * Builds the Swiss QR Code payload ("SPC", version 0200, coding 1 = UTF-8).
 * Exactly 31 elements separated by CR+LF, no trailing separator.
 */
export function buildQrPayload(d: QrBillData): string {
  const lines = [
    'SPC', // QRType
    '0200', // Version
    '1', // Coding type: UTF-8 restricted to Latin
    normalizeIban(d.iban),
    ...addressLines(d.creditor), // Cdtr (7)
    '', '', '', '', '', '', '', // UltmtCdtr (7) — reserved, must be empty
    formatAmountForQr(d.amount),
    d.currency,
    ...addressLines(d.debtor), // UltmtDbtr (7)
    d.referenceType,
    d.referenceType === 'NON' ? '' : normalizeReference(d.reference),
    toQrText(d.message, LIMITS.message),
    'EPD', // Trailer
  ]
  return lines.join('\r\n')
}
