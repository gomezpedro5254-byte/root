import type { Dict } from './i18n'

/**
 * Registry of root/ tools. Add yours here when you propose a new one
 * (see CONTRIBUTING.md → "Proporre un nuovo strumento").
 */
export interface RootApp {
  slug: string
  status: 'available' | 'planned'
  /** 'game' = kids' games section of the home page. Default: tool. */
  kind?: 'tool' | 'game'
  /** Display name when it differs from "root / slug" (games). */
  name?: string
  /** Folder of the app on the site (available apps only), e.g. 'qr-bill/'. */
  path?: string
  description: Dict<string>
}

/** Public repository of the collective. Change it when you fork. */
export const REPO_URL = 'https://github.com/root-local/root-local.github.io'

/**
 * Optional private contact for people applying to join the group.
 * Leave empty to use the public GitHub form instead.
 */
export const CONTACT_EMAIL = ''

/** Pre-filled GitHub issue forms (see .github/ISSUE_TEMPLATE/). */
export const PARTICIPATE = {
  suggest: `${REPO_URL}/issues/new?template=suggerimento.yml`,
  requestTool: `${REPO_URL}/issues/new?template=richiesta-strumento.yml`,
  join: CONTACT_EMAIL
    ? `mailto:${CONTACT_EMAIL}?subject=${encodeURIComponent('Candidatura root/')}`
    : `${REPO_URL}/issues/new?template=candidatura.yml`,
} as const

export const ROOT_APPS: RootApp[] = [
  {
    slug: 'qr-bill',
    status: 'available',
    path: 'qr-bill/',
    description: {
      it: 'Preventivi e fatture con Swiss QR-Bill',
      de: 'Offerten und Rechnungen mit Swiss QR-Bill',
      fr: 'Devis et factures avec Swiss QR-Bill',
      es: 'Presupuestos y facturas con Swiss QR-Bill',
      en: 'Quotes and invoices with Swiss QR-Bill',
    },
  },
  {
    slug: 'lettere-ch',
    status: 'available',
    path: 'lettere/',
    description: {
      it: 'Lettere formali svizzere (disdette, reclami, richieste)',
      de: 'Formelle Schweizer Briefe (Kündigungen, Reklamationen, Anfragen)',
      fr: 'Lettres formelles suisses (résiliations, réclamations, demandes)',
      es: 'Cartas formales suizas (bajas, reclamos, solicitudes)',
      en: 'Swiss formal letters (cancellations, complaints, requests)',
    },
  },
  {
    slug: 'puzlemagico',
    name: 'PuzleMágico',
    kind: 'game',
    status: 'available',
    // Separate repository (root-local/puzlemagico), served at the same origin.
    path: 'puzlemagico/',
    description: {
      it: 'Puzzle e giochi con le tue foto, con voce e lingue per bambini',
      de: 'Puzzles und Spiele mit deinen Fotos, mit Stimme, für Kinder',
      fr: 'Puzzles et jeux avec tes photos, avec voix, pour les enfants',
      es: 'Rompecabezas y juegos con tus fotos, con voz, para chicos',
      en: 'Puzzles and games with your own photos, with voice, for kids',
    },
  },
  {
    slug: 'fatture-mediche',
    status: 'planned',
    description: {
      it: 'Archivio e rimborsi delle fatture mediche',
      de: 'Archiv und Rückerstattung von Arztrechnungen',
      fr: 'Archive et remboursements des factures médicales',
      es: 'Archivo y reembolsos de facturas médicas',
      en: 'Medical bills archive and reimbursements',
    },
  },
  {
    slug: 'spese',
    status: 'planned',
    description: {
      it: 'Controllo delle spese personali e di casa',
      de: 'Persönliche und Haushaltsausgaben im Griff',
      fr: 'Suivi des dépenses personnelles et du ménage',
      es: 'Control de gastos personales y del hogar',
      en: 'Personal and household expense tracking',
    },
  },
]
