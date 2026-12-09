import type { Address, QrBillData } from '../types'
import { isQrIban, isSwissIban, normalizeIban } from './iban'
import { isValidQrReference, isValidScor } from './reference'

export type QrErrorCode =
  | 'ibanMissing'
  | 'ibanInvalid'
  | 'qrIbanNeedsQrr'
  | 'qrrNeedsQrIban'
  | 'qrrInvalid'
  | 'scorInvalid'
  | 'creditorName'
  | 'creditorTown'
  | 'creditorPostal'
  | 'creditorCountry'
  | 'debtorTown'
  | 'debtorCountry'
  | 'amountRange'

export interface QrError {
  field: string
  code: QrErrorCode
}

const COUNTRY = /^[A-Z]{2}$/

function hasText(s: string): boolean {
  return s.trim().length > 0
}

function addressErrors(a: Address, prefix: 'creditor' | 'debtor'): QrError[] {
  const errors: QrError[] = []
  if (prefix === 'creditor') {
    if (!hasText(a.name)) errors.push({ field: 'issuer.name', code: 'creditorName' })
    if (!hasText(a.postalCode)) errors.push({ field: 'issuer.postalCode', code: 'creditorPostal' })
    if (!hasText(a.town)) errors.push({ field: 'issuer.town', code: 'creditorTown' })
    if (!COUNTRY.test(a.country.trim().toUpperCase()))
      errors.push({ field: 'issuer.country', code: 'creditorCountry' })
  } else if (hasText(a.name)) {
    if (!hasText(a.town)) errors.push({ field: 'customer.town', code: 'debtorTown' })
    if (!COUNTRY.test(a.country.trim().toUpperCase()))
      errors.push({ field: 'customer.country', code: 'debtorCountry' })
  }
  return errors
}

export function validateQrBill(d: QrBillData): QrError[] {
  const errors: QrError[] = []
  const iban = normalizeIban(d.iban)

  if (iban === '') errors.push({ field: 'issuer.iban', code: 'ibanMissing' })
  else if (!isSwissIban(iban)) errors.push({ field: 'issuer.iban', code: 'ibanInvalid' })
  else {
    const qrIban = isQrIban(iban)
    if (qrIban && d.referenceType !== 'QRR') errors.push({ field: 'doc.referenceType', code: 'qrIbanNeedsQrr' })
    if (!qrIban && d.referenceType === 'QRR') errors.push({ field: 'doc.referenceType', code: 'qrrNeedsQrIban' })
  }

  if (d.referenceType === 'QRR' && !isValidQrReference(d.reference))
    errors.push({ field: 'doc.customReference', code: 'qrrInvalid' })
  if (d.referenceType === 'SCOR' && !isValidScor(d.reference))
    errors.push({ field: 'doc.customReference', code: 'scorInvalid' })

  errors.push(...addressErrors(d.creditor, 'creditor'))
  if (d.debtor) errors.push(...addressErrors(d.debtor, 'debtor'))

  if (d.amount !== null && (d.amount < 0.01 || d.amount > 999_999_999.99))
    errors.push({ field: 'doc.items', code: 'amountRange' })

  return errors
}
