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
    slug: 'scanner',
    status: 'available',
    path: 'scanner/',
    description: {
      it: 'Scansiona documenti con la fotocamera e crea PDF, senza caricarli da nessuna parte',
      de: 'Dokumente mit der Kamera scannen und PDFs erstellen, ohne sie hochzuladen',
      fr: 'Scanne des documents avec l’appareil photo et crée des PDF, sans les envoyer nulle part',
      es: 'Escanea documentos con la cámara y arma PDF, sin subirlos a ningún lado',
      en: 'Scan documents with your camera and make PDFs, without uploading them anywhere',
    },
  },
  {
    slug: 'pdf',
    status: 'available',
    path: 'pdf/',
    description: {
      it: 'Unisci, riordina, ruota, separa, firma e comprimi PDF senza caricarli',
      de: 'PDFs zusammenfügen, sortieren, drehen, aufteilen, unterschreiben und komprimieren, ohne Upload',
      fr: 'Fusionne, réordonne, pivote, sépare, signe et compresse des PDF sans les envoyer',
      es: 'Une, ordena, rota, separa, firma y comprime PDF sin subirlos',
      en: 'Merge, reorder, rotate, split, sign and compress PDFs without uploading them',
    },
  },
  {
    slug: 'filigrana',
    status: 'available',
    path: 'filigrana/',
    description: {
      it: 'Filigrana sulle copie di passaporto e carta d’identità, e copertura dei dati che non servono',
      de: 'Wasserzeichen auf Pass- und ID-Kopien, und Abdecken nicht benötigter Daten',
      fr: 'Filigrane sur les copies de passeport et carte d’identité, et masquage des données inutiles',
      es: 'Marca de agua en copias de pasaporte y documento, y tapar los datos que no hacen falta',
      en: 'Watermark copies of your passport or ID card, and cover data that isn’t needed',
    },
  },
  {
    slug: 'cv',
    status: 'available',
    path: 'cv/',
    description: {
      it: 'Curriculum vitae in PDF e Word, gratis, senza account né pagamento al download',
      de: 'Lebenslauf als PDF und Word, gratis, ohne Konto und ohne Bezahlung beim Download',
      fr: 'CV en PDF et Word, gratuit, sans compte ni paiement au téléchargement',
      es: 'Currículum en PDF y Word, gratis, sin cuenta ni pago al descargar',
      en: 'CV in PDF and Word, free, with no account and no paywall at download',
    },
  },
  {
    slug: 'puzlemagico',
    name: 'Mundo Mágico',
    kind: 'game',
    status: 'available',
    // Separate repository (root-local/puzlemagico), served at the same origin.
    path: 'puzlemagico/',
    description: {
      it: 'Un computer giocattolo per bambini dai 4 ai 7 anni: puzzle con le proprie foto, musica, disegno, lettere, orologio e altro. Tempo di gioco e PIN per i genitori. Funziona senza internet.',
      de: 'Ein Spielzeugcomputer für Kinder von 4 bis 7 Jahren: Puzzles mit eigenen Fotos, Musik, Malen, Buchstaben, Uhr und mehr. Spielzeit und Eltern-PIN. Funktioniert ohne Internet.',
      fr: 'Un ordinateur jouet pour les enfants de 4 à 7 ans : puzzles avec ses propres photos, musique, dessin, lettres, horloge et plus. Temps de jeu et code parental. Fonctionne sans internet.',
      es: 'Una compu de juguete para chicos de 4 a 7 años: rompecabezas con fotos propias, música, pintar, letras, reloj y más. Tiempo de juego y PIN para padres. Funciona sin internet.',
      en: 'A toy computer for children aged 4 to 7: puzzles with your own photos, music, drawing, letters, clock and more. Play-time limit and parent PIN. Works offline.',
    },
  },
  {
    slug: 'fatture-mediche',
    status: 'available',
    path: 'fatture-mediche/',
    description: {
      it: 'Fatture mediche, franchigia e rimborsi della cassa malati, con il totale per le imposte',
      de: 'Arztrechnungen, Franchise und Rückerstattungen der Krankenkasse, mit Total für die Steuern',
      fr: 'Factures médicales, franchise et remboursements de la caisse maladie, avec le total pour les impôts',
      es: 'Facturas médicas, franquicia y reembolsos de la caja de salud, con el total para impuestos',
      en: 'Medical bills, deductible and insurer refunds, with the total for your tax return',
    },
  },
  {
    slug: 'cuaderno',
    status: 'available',
    path: 'cuaderno/',
    description: {
      it: 'Il quaderno del locale: cassa, spese e fatture, scorte, fornitori, costi dei prodotti e rapporti',
      de: 'Das Heft für dein Lokal: Kasse, Ausgaben und Rechnungen, Vorräte, Lieferanten, Produktkosten und Berichte',
      fr: 'Le cahier de ton établissement : caisse, dépenses et factures, stocks, fournisseurs, coûts des produits et rapports',
      es: 'El cuaderno del local: caja, gastos y facturas, stock, proveedores, costos de los productos y reportes',
      en: 'The notebook for your food business: till, expenses and invoices, stock, suppliers, product costs and reports',
    },
  },
  {
    slug: 'agenda',
    status: 'available',
    path: 'agenda/',
    description: {
      it: 'L’agenda di chi accudisce bambini: la giornata, gli avvisi, le note scritte a mano, le ore e gli incassi',
      de: 'Die Agenda für die Kinderbetreuung: Tagesablauf, Erinnerungen, handschriftliche Notizen, Stunden und Bezahlungen',
      fr: 'L’agenda de la garde d’enfants : la journée, les rappels, les notes manuscrites, les heures et les paiements',
      es: 'La agenda de quien cuida chicos: el día, los avisos, las notas a mano, las horas y los cobros',
      en: 'The diary for looking after children: the day, reminders, handwritten notes, hours and payments',
    },
  },
  {
    slug: 'scadenze',
    status: 'available',
    path: 'scadenze/',
    description: {
      it: 'Contratti e termini di disdetta: cassa malati, assicurazioni, affitto, telefono e abbonamenti, con avvisi nel calendario e lettera pronta',
      de: 'Verträge und Kündigungsfristen: Krankenkasse, Versicherungen, Miete, Telefon und Abos, mit Kalender-Erinnerung und fertigem Kündigungsbrief',
      fr: 'Contrats et délais de résiliation : caisse maladie, assurances, loyer, téléphone et abonnements, avec rappels dans le calendrier et lettre prête',
      es: 'Contratos y plazos para darlos de baja: caja de salud, seguros, alquiler, teléfono y suscripciones, con avisos en el calendario y la carta lista',
      en: 'Contracts and cancellation deadlines: health insurance, insurance, rent, phone and subscriptions, with calendar reminders and a ready letter',
    },
  },
  {
    slug: 'spese',
    status: 'available',
    path: 'spese/',
    description: {
      it: 'Le spese di casa: l’estratto conto della banca letto nel browser, categorie automatiche, budget e confronto tra i mesi',
      de: 'Die Haushaltsausgaben: Kontoauszug der Bank im Browser gelesen, automatische Kategorien, Budgets und Monatsvergleich',
      fr: 'Les dépenses du ménage : relevé bancaire lu dans le navigateur, catégories automatiques, budgets et comparaison des mois',
      es: 'Los gastos de la casa: el extracto del banco leído en el navegador, categorías automáticas, presupuestos y comparación entre meses',
      en: 'Household spending: your bank statement read in the browser, automatic categories, budgets and month-by-month comparison',
    },
  },
]
