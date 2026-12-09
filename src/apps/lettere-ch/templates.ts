import type { LetterLang, TemplateId } from './types'

/**
 * Letter templates. Text in [square brackets] is a placeholder the user must
 * complete; the app counts and flags any that are left.
 * Wording follows common Swiss practice; it is not legal advice.
 */

export interface LetterDefaults {
  salutation: string
  closing: string
  registered: string
  enclosures: string
}

export const LETTER_DEFAULTS: Record<LetterLang, LetterDefaults> = {
  it: { salutation: 'Gentili signore e signori,', closing: 'Cordiali saluti', registered: 'RACCOMANDATA', enclosures: 'Allegati' },
  de: { salutation: 'Sehr geehrte Damen und Herren', closing: 'Freundliche Grüsse', registered: 'EINSCHREIBEN', enclosures: 'Beilagen' },
  fr: {
    salutation: 'Madame, Monsieur,',
    closing: 'Veuillez agréer, Madame, Monsieur, mes salutations distinguées.',
    registered: 'RECOMMANDÉ',
    enclosures: 'Annexes',
  },
  en: { salutation: 'Dear Sir or Madam,', closing: 'Yours faithfully,', registered: 'REGISTERED MAIL', enclosures: 'Enclosures' },
}

export interface Template {
  subject: string
  body: string
  /** Registered mail recommended (e.g. tenancy termination). */
  registered?: boolean
}

type TemplateSet = Record<Exclude<TemplateId, 'free'>, Template>

const it: TemplateSet = {
  'cancel-contract': {
    subject: 'Disdetta del contratto n. [numero contratto]',
    body:
      'Con la presente disdico il contratto/abbonamento n. [numero contratto] intestato a [nome] con effetto al [data], nel rispetto del termine di disdetta previsto.\n\n' +
      'Vi prego di confermarmi per iscritto la ricezione della disdetta e la data di cessazione del contratto. Revoco inoltre eventuali autorizzazioni di addebito (LSV) legate a questo contratto.',
  },
  'cancel-rent': {
    registered: true,
    subject: 'Disdetta del contratto di locazione – [indirizzo dell’appartamento]',
    body:
      'Con la presente disdico il contratto di locazione per l’appartamento in [indirizzo, piano, numero] per la prossima scadenza contrattuale del [data], nel rispetto del termine di disdetta.\n\n' +
      'Vi prego di confermarmi la ricezione della disdetta e di contattarmi per fissare la data della riconsegna dell’appartamento. Se trovo un inquilino subentrante solvibile, vi comunicherò i suoi dati.\n\n' +
      '[Se l’appartamento è l’abitazione familiare, la disdetta va firmata da entrambi i coniugi o partner registrati.]',
  },
  complaint: {
    subject: 'Reclamo – [prodotto/servizio], n. [ordine/fattura]',
    body:
      'Il [data] ho acquistato/ricevuto [prodotto o servizio] (n. [ordine/fattura]). Purtroppo [descrizione del problema].\n\n' +
      'Vi chiedo pertanto di [riparare / sostituire / rimborsare / correggere la fattura] entro il [data]. In allegato trovate una copia della ricevuta e [foto / documenti].\n\n' +
      'Resto in attesa di una vostra risposta scritta.',
  },
  request: {
    subject: 'Richiesta di [documenti / informazioni]',
    body:
      'Vi chiedo cortesemente di inviarmi [documento o informazione richiesta] relativo a [contratto / pratica n.].\n\n' +
      'Mi serve per [motivo, facoltativo]. Potete inviarlo all’indirizzo indicato sopra [oppure per e-mail a …].\n\n' +
      'Vi ringrazio per la collaborazione.',
  },
}

const de: TemplateSet = {
  'cancel-contract': {
    subject: 'Kündigung des Vertrags Nr. [Vertragsnummer]',
    body:
      'Hiermit kündige ich den Vertrag bzw. das Abonnement Nr. [Vertragsnummer], lautend auf [Name], unter Einhaltung der vertraglichen Kündigungsfrist per [Datum].\n\n' +
      'Bitte bestätigen Sie mir den Eingang dieser Kündigung sowie das Vertragsende schriftlich. Allfällige Lastschriftermächtigungen (LSV) für diesen Vertrag widerrufe ich hiermit.',
  },
  'cancel-rent': {
    registered: true,
    subject: 'Kündigung des Mietvertrags – [Adresse der Wohnung]',
    body:
      'Hiermit kündige ich den Mietvertrag für die Wohnung an der [Adresse, Stockwerk, Nummer] unter Einhaltung der Kündigungsfrist auf den nächstmöglichen Termin, den [Datum].\n\n' +
      'Bitte bestätigen Sie mir den Eingang dieser Kündigung und kontaktieren Sie mich, um einen Termin für die Wohnungsabgabe zu vereinbaren. Sollte ich einen zahlungsfähigen Nachmieter finden, teile ich Ihnen seine Angaben mit.\n\n' +
      '[Handelt es sich um die Familienwohnung, muss die Kündigung von beiden Ehegatten bzw. eingetragenen Partnern unterzeichnet werden.]',
  },
  complaint: {
    subject: 'Reklamation – [Produkt/Dienstleistung], Nr. [Bestellung/Rechnung]',
    body:
      'Am [Datum] habe ich [Produkt oder Dienstleistung] gekauft bzw. erhalten (Nr. [Bestellung/Rechnung]). Leider [Beschreibung des Problems].\n\n' +
      'Ich bitte Sie deshalb, bis am [Datum] [zu reparieren / zu ersetzen / den Betrag zurückzuerstatten / die Rechnung zu korrigieren]. Eine Kopie der Quittung sowie [Fotos / Unterlagen] lege ich bei.\n\n' +
      'Ich freue mich auf Ihre schriftliche Antwort.',
  },
  request: {
    subject: 'Anfrage: [Unterlagen / Auskunft]',
    body:
      'Bitte senden Sie mir [gewünschtes Dokument oder Auskunft] zu [Vertrag / Dossier Nr.].\n\n' +
      'Ich benötige es für [Zweck, optional]. Sie können es an die obenstehende Adresse [oder per E-Mail an …] senden.\n\n' +
      'Besten Dank für Ihre Unterstützung.',
  },
}

const fr: TemplateSet = {
  'cancel-contract': {
    subject: 'Résiliation du contrat n° [numéro de contrat]',
    body:
      'Par la présente, je résilie le contrat / l’abonnement n° [numéro de contrat] au nom de [nom] pour le [date], en respectant le délai de résiliation prévu.\n\n' +
      'Je vous prie de me confirmer par écrit la réception de cette résiliation ainsi que la date de fin du contrat. Je révoque également toute autorisation de prélèvement (LSV) liée à ce contrat.',
  },
  'cancel-rent': {
    registered: true,
    subject: 'Résiliation du bail – [adresse du logement]',
    body:
      'Par la présente, je résilie le bail de l’appartement situé [adresse, étage, numéro] pour la prochaine échéance, soit le [date], en respectant le délai de congé.\n\n' +
      'Je vous prie de me confirmer la réception de cette résiliation et de me contacter afin de fixer la date de l’état des lieux de sortie. Si je trouve un locataire de remplacement solvable, je vous transmettrai ses coordonnées.\n\n' +
      '[S’il s’agit du logement de la famille, la résiliation doit être signée par les deux époux ou partenaires enregistrés.]',
  },
  complaint: {
    subject: 'Réclamation – [produit/service], n° [commande/facture]',
    body:
      'Le [date], j’ai acheté / reçu [produit ou service] (n° [commande/facture]). Malheureusement, [description du problème].\n\n' +
      'Je vous prie donc de [réparer / remplacer / rembourser / corriger la facture] d’ici au [date]. Vous trouverez ci-joint une copie du justificatif ainsi que [photos / documents].\n\n' +
      'Dans l’attente de votre réponse écrite,',
  },
  request: {
    subject: 'Demande de [documents / renseignements]',
    body:
      'Je vous prie de bien vouloir m’envoyer [document ou renseignement souhaité] concernant [contrat / dossier n°].\n\n' +
      'J’en ai besoin pour [motif, facultatif]. Vous pouvez l’envoyer à l’adresse ci-dessus [ou par e-mail à …].\n\n' +
      'Je vous remercie de votre collaboration.',
  },
}

const en: TemplateSet = {
  'cancel-contract': {
    subject: 'Cancellation of contract no. [contract number]',
    body:
      'I hereby cancel contract / subscription no. [contract number] in the name of [name], effective [date], in accordance with the agreed notice period.\n\n' +
      'Please confirm in writing that you have received this cancellation and the date on which the contract ends. I also revoke any direct debit authorisation (LSV) linked to this contract.',
  },
  'cancel-rent': {
    registered: true,
    subject: 'Termination of tenancy – [flat address]',
    body:
      'I hereby give notice to terminate the lease for the flat at [address, floor, number] as of the next possible termination date, [date], in compliance with the notice period.\n\n' +
      'Please confirm receipt of this notice and contact me to arrange the handover of the flat. If I find a solvent replacement tenant, I will send you their details.\n\n' +
      '[If the flat is the family home, the notice must be signed by both spouses or registered partners.]',
  },
  complaint: {
    subject: 'Complaint – [product/service], no. [order/invoice]',
    body:
      'On [date] I bought / received [product or service] (no. [order/invoice]). Unfortunately, [description of the problem].\n\n' +
      'I therefore ask you to [repair / replace / refund / correct the invoice] by [date]. Please find enclosed a copy of the receipt and [photos / documents].\n\n' +
      'I look forward to your written reply.',
  },
  request: {
    subject: 'Request for [documents / information]',
    body:
      'Please send me [requested document or information] regarding [contract / file no.].\n\n' +
      'I need it for [purpose, optional]. You can send it to the address above [or by email to …].\n\n' +
      'Thank you for your help.',
  },
}

const SETS: Record<LetterLang, TemplateSet> = { it, de, fr, en }

export function getTemplate(id: TemplateId, lang: LetterLang): Template {
  if (id === 'free') return { subject: '', body: '' }
  return SETS[lang][id]
}

/** Placeholders like "[date]" still present in the text. */
export function countPlaceholders(...texts: string[]): number {
  return texts.reduce((n, t) => n + (t.match(/\[[^\]\n]{1,80}\]/g)?.length ?? 0), 0)
}
