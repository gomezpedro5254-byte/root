import type { BillDocument, Issuer } from './types'
import { todayIso } from './lib/format'

/**
 * FICTITIOUS demo data — a carpenter in Caslano (TI).
 * The IBAN is the public QR-IBAN test account from the Swiss Implementation
 * Guidelines; it is not a real customer account. Do not pay.
 */
export const SAMPLE_ISSUER: Issuer = {
  name: 'Falegnameria Bernasconi Sagl',
  street: 'Via Cantonale',
  buildingNumber: '24',
  postalCode: '6987',
  town: 'Caslano',
  country: 'CH',
  email: 'info@esempio-falegnameria.ch',
  phone: '+41 91 000 00 00',
  vatNumber: 'CHE-000.000.000 IVA',
  iban: 'CH44 3199 9123 0008 8901 2',
  currency: 'CHF',
}

export function sampleDocument(): BillDocument {
  return {
    id: 'sample',
    kind: 'invoice',
    number: '2026-041',
    date: todayIso(),
    termDays: 30,
    noDueDate: false,
    customer: {
      name: 'Laura Fontana',
      street: 'Via Nassa',
      buildingNumber: '5',
      postalCode: '6900',
      town: 'Lugano',
      country: 'CH',
    },
    customerRef: '1207',
    items: [
      { id: 'a', description: 'Tavolo da pranzo in noce massello, 180 × 90 cm, finitura a olio naturale', quantity: 1, unitPrice: 2850, vatRate: 8.1 },
      { id: 'b', description: 'Panca in noce abbinata', quantity: 2, unitPrice: 420, vatRate: 8.1 },
      { id: 'c', description: 'Trasporto e montaggio a domicilio (Lugano)', quantity: 3.5, unitPrice: 85, vatRate: 8.1 },
    ],
    vatEnabled: true,
    round5: true,
    notes: 'Grazie per la fiducia. Legno certificato FSC proveniente dal Ticino.',
    conditions: '',
    referenceType: 'QRR',
    customReference: '',
    message: 'Fattura 2026-041',
    lang: 'it',
    updatedAt: Date.now(),
  }
}
