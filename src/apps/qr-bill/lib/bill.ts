import type { BillDocument, Issuer, QrBillData, ReferenceType } from '../types'
import { isQrIban } from './iban'
import { makeQrReference, makeScor, normalizeReference } from './reference'
import { computeTotals } from './totals'

/** With a QR-IBAN the reference must be QRR; with a normal IBAN it can't be. */
export function effectiveReferenceType(doc: BillDocument, issuer: Issuer): ReferenceType {
  if (isQrIban(issuer.iban)) return 'QRR'
  return doc.referenceType === 'QRR' ? 'SCOR' : doc.referenceType
}

export function resolveReference(doc: BillDocument, issuer: Issuer): { type: ReferenceType; reference: string } {
  const type = effectiveReferenceType(doc, issuer)
  const custom = normalizeReference(doc.customReference)
  if (type === 'NON') return { type, reference: '' }
  if (custom) return { type, reference: custom }
  if (type === 'QRR') return { type, reference: makeQrReference(`${doc.customerRef}${doc.number}`) }
  return { type, reference: makeScor(doc.number) }
}

export function toQrBillData(doc: BillDocument, issuer: Issuer): QrBillData {
  const { total } = computeTotals(doc, issuer.currency)
  const { type, reference } = resolveReference(doc, issuer)
  const hasDebtor = doc.customer.name.trim() !== ''
  return {
    iban: issuer.iban,
    creditor: issuer,
    amount: total > 0 ? total : null,
    currency: issuer.currency,
    debtor: hasDebtor ? doc.customer : null,
    referenceType: type,
    reference,
    message: doc.message,
  }
}
