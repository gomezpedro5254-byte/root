import type { DocLang } from './types'

/**
 * Text printed ON the document. Payment-part wording follows the official
 * Swiss QR-Bill terminology for each language.
 */
export interface DocText {
  invoice: string
  quote: string
  number: string
  date: string
  due: string
  validUntil: string
  customerRef: string
  description: string
  qty: string
  unitPrice: string
  vat: string
  amount: string
  subtotal: string
  vatOn: (rate: string, base: string) => string
  rounding: string
  total: string
  notes: string
  conditions: string
  vatNumber: string
  paymentTerms: (days: number) => string
  quoteValidity: (days: number) => string
  page: (n: number, of: number) => string
  continued: string
  // Payment part (official terms)
  receipt: string
  paymentPart: string
  accountPayableTo: string
  reference: string
  additionalInfo: string
  payableBy: string
  payableByBlank: string
  currency: string
  amountSlip: string
  acceptancePoint: string
  separate: string
}

const it: DocText = {
  invoice: 'Fattura',
  quote: 'Preventivo',
  number: 'Numero',
  date: 'Data',
  due: 'Scadenza',
  validUntil: 'Valido fino al',
  customerRef: 'Vostro riferimento',
  description: 'Descrizione',
  qty: 'Qtà',
  unitPrice: 'Prezzo unit.',
  vat: 'IVA',
  amount: 'Importo',
  subtotal: 'Subtotale',
  vatOn: (r, b) => `IVA ${r} su ${b}`,
  rounding: 'Arrotondamento',
  total: 'Totale',
  notes: 'Note',
  conditions: 'Condizioni',
  vatNumber: 'N. IVA',
  paymentTerms: (d) => `Pagabile entro ${d} giorni.`,
  quoteValidity: (d) => `Offerta valida ${d} giorni.`,
  page: (n, of) => `Pagina ${n} / ${of}`,
  continued: 'Continua alla pagina seguente',
  receipt: 'Ricevuta',
  paymentPart: 'Sezione pagamento',
  accountPayableTo: 'Conto / Pagabile a',
  reference: 'Riferimento',
  additionalInfo: 'Informazioni supplementari',
  payableBy: 'Pagabile da',
  payableByBlank: 'Pagabile da (nome/indirizzo)',
  currency: 'Valuta',
  amountSlip: 'Importo',
  acceptancePoint: 'Punto di accettazione',
  separate: 'Da staccare prima del versamento',
}

const de: DocText = {
  invoice: 'Rechnung',
  quote: 'Offerte',
  number: 'Nummer',
  date: 'Datum',
  due: 'Fällig am',
  validUntil: 'Gültig bis',
  customerRef: 'Ihre Referenz',
  description: 'Beschreibung',
  qty: 'Menge',
  unitPrice: 'Einzelpreis',
  vat: 'MWST',
  amount: 'Betrag',
  subtotal: 'Zwischensumme',
  vatOn: (r, b) => `MWST ${r} auf ${b}`,
  rounding: 'Rundung',
  total: 'Total',
  notes: 'Bemerkungen',
  conditions: 'Bedingungen',
  vatNumber: 'MWST-Nr.',
  paymentTerms: (d) => `Zahlbar innert ${d} Tagen.`,
  quoteValidity: (d) => `Offerte gültig ${d} Tage.`,
  page: (n, of) => `Seite ${n} / ${of}`,
  continued: 'Fortsetzung auf der nächsten Seite',
  receipt: 'Empfangsschein',
  paymentPart: 'Zahlteil',
  accountPayableTo: 'Konto / Zahlbar an',
  reference: 'Referenz',
  additionalInfo: 'Zusätzliche Informationen',
  payableBy: 'Zahlbar durch',
  payableByBlank: 'Zahlbar durch (Name/Adresse)',
  currency: 'Währung',
  amountSlip: 'Betrag',
  acceptancePoint: 'Annahmestelle',
  separate: 'Vor der Einzahlung abzutrennen',
}

const fr: DocText = {
  invoice: 'Facture',
  quote: 'Devis',
  number: 'Numéro',
  date: 'Date',
  due: 'Échéance',
  validUntil: "Valable jusqu'au",
  customerRef: 'Votre référence',
  description: 'Description',
  qty: 'Qté',
  unitPrice: 'Prix unit.',
  vat: 'TVA',
  amount: 'Montant',
  subtotal: 'Sous-total',
  vatOn: (r, b) => `TVA ${r} sur ${b}`,
  rounding: 'Arrondi',
  total: 'Total',
  notes: 'Remarques',
  conditions: 'Conditions',
  vatNumber: 'N° TVA',
  paymentTerms: (d) => `Payable dans les ${d} jours.`,
  quoteValidity: (d) => `Offre valable ${d} jours.`,
  page: (n, of) => `Page ${n} / ${of}`,
  continued: 'Suite à la page suivante',
  receipt: 'Récépissé',
  paymentPart: 'Section paiement',
  accountPayableTo: 'Compte / Payable à',
  reference: 'Référence',
  additionalInfo: 'Informations supplémentaires',
  payableBy: 'Payable par',
  payableByBlank: 'Payable par (nom/adresse)',
  currency: 'Monnaie',
  amountSlip: 'Montant',
  acceptancePoint: 'Point de dépôt',
  separate: 'A détacher avant le versement',
}

const en: DocText = {
  invoice: 'Invoice',
  quote: 'Quote',
  number: 'Number',
  date: 'Date',
  due: 'Due date',
  validUntil: 'Valid until',
  customerRef: 'Your reference',
  description: 'Description',
  qty: 'Qty',
  unitPrice: 'Unit price',
  vat: 'VAT',
  amount: 'Amount',
  subtotal: 'Subtotal',
  vatOn: (r, b) => `VAT ${r} on ${b}`,
  rounding: 'Rounding',
  total: 'Total',
  notes: 'Notes',
  conditions: 'Terms',
  vatNumber: 'VAT no.',
  paymentTerms: (d) => `Payable within ${d} days.`,
  quoteValidity: (d) => `Quote valid for ${d} days.`,
  page: (n, of) => `Page ${n} / ${of}`,
  continued: 'Continued on next page',
  receipt: 'Receipt',
  paymentPart: 'Payment part',
  accountPayableTo: 'Account / Payable to',
  reference: 'Reference',
  additionalInfo: 'Additional information',
  payableBy: 'Payable by',
  payableByBlank: 'Payable by (name/address)',
  currency: 'Currency',
  amountSlip: 'Amount',
  acceptancePoint: 'Acceptance point',
  separate: 'Separate before paying in',
}

export const DOC_TEXT: Record<DocLang, DocText> = { it, de, fr, en }
