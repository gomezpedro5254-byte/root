/** Data model of root / agenda (everything in localStorage under root/agenda/data; note images in IndexedDB). */

export const MOVE_TYPES = [
  'arrivo', // morning arrival at home
  'scuola', // take to school
  'asilo', // take to kindergarten
  'pranzo', // pick up for lunch and take home
  'pranzoCasa', // lunch at home
  'ritorno', // take back to school
  'uscitaAsilo', // kindergarten exit → park
  'uscitaScuola', // primary school exit → park
  'parco', // park
  'consegna', // hand over / pick up at the park
  'casa', // take home
  'terapia', // outpatient / therapy
  'spagnolo', // Spanish class
  'merenda', // snack
  'altro', // other (free text)
] as const
export type MoveType = (typeof MOVE_TYPES)[number]

export const REASONS = [
  'promemoria',
  'uscireBimbi',
  'uscireScuola',
  'colazione',
  'pranzo',
  'merenda',
  'zaino',
  'medicina',
  'pannolino',
  'riposino',
  'sveglia',
  'bagnetto',
  'chiamare',
  'messaggio',
  'visita',
  'comprare',
  'pagamento',
  'altro',
] as const
export type Reason = (typeof REASONS)[number]

export interface Move {
  id: string
  days: number[] // 0 = Sunday … 6 = Saturday
  time: string // HH:MM, 30-minute steps
  type: MoveType
  note: string
}

export interface Kid {
  id: string
  name: string
  rate: number | null // CHF per hour
  days: number[]
  paused: boolean
  pauses: [string, string | null][] // ISO date ranges (inclusive) without care, for billing
  auto: boolean // hours computed from the agenda
  autoFrom: string // ISO date from which automatic hours count
  paidTo: { d: string; m: number } | null // everything up to this day + minute is paid
  moves: Move[]
}

export interface Override {
  time?: string
  cancel?: true
}

export interface Extra {
  id: string
  kidId: string // '' = general
  time: string
  type: MoveType
  note: string
}

export interface Alarm {
  id: string
  ref?: string // 'r:<moveId>' or 'x:<extraId>'
  off?: number // minutes before the item
  time?: string // free reminder
  reason?: Reason
  noteId?: string
  snooze?: string
  fired: boolean
}

export interface Day {
  ov: Record<string, Override>
  extras: Extra[]
  done: Record<string, true>
  alarms: Alarm[]
}

export interface Note {
  id: string // also the key of its image in IndexedDB
  date: string
  kidId: string // '' = the day
  text: string
  src: 'mano' | 'foto'
  ts: number
}

export interface Hour {
  id: string
  kidId: string
  mins: number // may be negative (manual correction)
  date: string
  ts: number
  paid: boolean
  payId?: string
}

export interface Payment {
  id: string
  kidId: string
  mins: number
  amount: number
  rate: number
  ts: number
  prev: { d: string; m: number } | null // paidTo before this payment (for undo)
}

export interface Settings {
  sound: boolean
  onboarded: boolean
  lastBackup: number | null
}

export interface Data {
  kids: Kid[]
  days: Record<string, Day>
  notes: Note[]
  hours: Hour[]
  payments: Payment[]
  settings: Settings
}

export const emptyData = (): Data => ({
  kids: [],
  days: {},
  notes: [],
  hours: [],
  payments: [],
  settings: { sound: true, onboarded: false, lastBackup: null },
})

export const emptyDay = (): Day => ({ ov: {}, extras: [], done: {}, alarms: [] })
