/**
 * root / cuaderno — data model. Collection and field names follow the original
 * Cuaderno app, so its backups ({app:'cuaderno', v:2, data}) restore here as-is.
 * - prodotti = what the shop buys (ingredients / supplies, "insumos").
 * - pizze    = what the shop sells (products on the menu, any kind).
 */

export const UNITS = ['kg', 'l', 'pz'] as const
export type Unit = (typeof UNITS)[number]

export const STOCK = ['ok', 'poco', 'finito'] as const
export type Stock = (typeof STOCK)[number]

export const PAYMENTS = ['contanti', 'fattura', 'carta'] as const
export type Payment = (typeof PAYMENTS)[number]

export const CHANNELS = ['whatsapp', 'telefono', 'email', 'passa'] as const
export type Channel = (typeof CHANNELS)[number]

/** Daily cash close, keyed by date (yyyy-mm-dd). */
export interface Giorno {
  id: string
  date: string
  /** Takings at the table (VAT 8.1 %). */
  locale: number
  /** Takeaway and delivery (VAT 2.6 %). */
  asporto: number
  /** Of which in cash. */
  contanti: number
  /** Products sold that day (optional), product id → count. */
  pizze: Record<string, number>
  chiuso: boolean
  ocr?: string
  demo?: boolean
  ts: number
}

export interface Spesa {
  id: string
  date: string
  /** Supplier id, 'super' (supermarket) or ''. */
  fornitoreId: string
  fornitoreNome?: string
  importo: number
  pagamento: Payment
  nota: string
  /** Due date, only for invoices. */
  scadenza: string
  pagata: boolean
  pagataIl?: string
  ocr?: string
  demo?: boolean
  ts: number
}

export interface Fornitore {
  id: string
  nome: string
  canale: Channel
  contatto: string
  /** Weekday it delivers (0 = Sunday … 6), or '' for none. */
  giorno: number | ''
  pagamento: 'contanti' | 'fattura'
  demo?: boolean
}

export interface Prodotto {
  id: string
  nome: string
  unita: Unit
  /** Price per kg, litre or piece. 0 = unknown. */
  prezzo: number
  fornitoreId: string
  stato: Stock
  demo?: boolean
}

export interface Ingrediente {
  prodottoId: string
  /** Grams, millilitres or pieces. */
  qta: number
}

export interface Pizza {
  id: string
  nome: string
  prezzo: number
  ingredienti: Ingrediente[]
  demo?: boolean
}

export interface ListaItem {
  id: string
  testo: string
  fornitoreId: string
  demo?: boolean
}

export interface AppConfig {
  nome: string
  /** Weekdays the shop is always closed. */
  chiusura: number[]
  avviato: boolean
}

export interface Data {
  giorni: Record<string, Giorno>
  spese: Record<string, Spesa>
  fornitori: Record<string, Fornitore>
  prodotti: Record<string, Prodotto>
  pizze: Record<string, Pizza>
  lista: Record<string, ListaItem>
  config: { app?: AppConfig }
}

export const emptyData = (): Data => ({ giorni: {}, spese: {}, fornitori: {}, prodotti: {}, pizze: {}, lista: {}, config: {} })

/** The supermarket is always there as a "supplier". */
export const SUPER = 'super'
