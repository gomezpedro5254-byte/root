export type Currency = 'CHF' | 'EUR'
export type DocKind = 'quote' | 'invoice'
/** Language of the printed document. QR-Bill is official in IT / DE / FR / EN. */
export type DocLang = 'it' | 'de' | 'fr' | 'en'
export type ReferenceType = 'QRR' | 'SCOR' | 'NON'
export type VatRate = 0 | 2.6 | 3.8 | 8.1

export const VAT_RATES: readonly VatRate[] = [0, 2.6, 3.8, 8.1]

/** Structured address (type "S"), the only one allowed since Nov 2025. */
export interface Address {
  name: string
  street: string
  buildingNumber: string
  postalCode: string
  town: string
  country: string
}

export interface Issuer extends Address {
  email: string
  phone: string
  /** UID / IVA number, e.g. CHE-123.456.789 IVA */
  vatNumber: string
  iban: string
  currency: Currency
}

export interface LineItem {
  id: string
  description: string
  quantity: number
  unitPrice: number
  vatRate: VatRate
}

export interface BillDocument {
  id: string
  kind: DocKind
  number: string
  /** ISO date yyyy-mm-dd */
  date: string
  /** invoice: payment term in days; quote: validity in days */
  termDays: number
  /** Invoice without a due date (no "due" field, no payment-term line). */
  noDueDate: boolean
  customer: Address
  customerRef: string
  items: LineItem[]
  vatEnabled: boolean
  /** Round the total to 0.05 (Swiss cash rounding, CHF only). */
  round5: boolean
  notes: string
  conditions: string
  referenceType: ReferenceType
  /** Empty = generated automatically from the document number. */
  customReference: string
  /** Unstructured message on the payment part (max 140). */
  message: string
  lang: DocLang
  updatedAt: number
}

/** Input of the Swiss QR code payload generator. */
export interface QrBillData {
  iban: string
  creditor: Address
  amount: number | null
  currency: Currency
  debtor: Address | null
  referenceType: ReferenceType
  reference: string
  message: string
}
