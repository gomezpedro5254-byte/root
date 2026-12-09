/** Language of the printed letter (Swiss national languages + English). */
export type LetterLang = 'it' | 'de' | 'fr' | 'en'
export const LETTER_LANGS: readonly LetterLang[] = ['it', 'de', 'fr', 'en']

export type TemplateId = 'free' | 'cancel-contract' | 'cancel-rent' | 'complaint' | 'request'
export const TEMPLATE_IDS: readonly TemplateId[] = ['cancel-contract', 'cancel-rent', 'complaint', 'request', 'free']

export interface Person {
  name: string
  /** Optional second line: department, c/o, company… */
  line2: string
  street: string
  buildingNumber: string
  postalCode: string
  town: string
  country: string
}

export interface Letter {
  id: string
  templateId: TemplateId
  lang: LetterLang
  recipient: Person
  /** Mark as registered mail ("Raccomandata" / "Einschreiben"…). */
  registered: boolean
  place: string
  /** ISO date yyyy-mm-dd */
  date: string
  subject: string
  salutation: string
  body: string
  closing: string
  signature: string
  enclosures: string
  updatedAt: number
}
