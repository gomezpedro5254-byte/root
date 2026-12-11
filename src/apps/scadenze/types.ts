/** Kind of contract: picks sensible defaults and the right cancellation letter. */
export type Category = 'lamal' | 'insurance' | 'rent' | 'telecom' | 'subscription' | 'other'
export const CATEGORIES: readonly Category[] = ['lamal', 'insurance', 'rent', 'telecom', 'subscription', 'other']

/**
 * How a contract can end:
 * - term: it runs until `termEnd` and renews itself every `renewMonths` (0 = it just ends);
 * - monthly: open-ended, it can end on the last day of any month;
 * - dates: it can end only on fixed days of the year (`dates`, "MM-DD"), e.g. LaMal or rent.
 */
export type Rule = 'term' | 'monthly' | 'dates'
export const RULES: readonly Rule[] = ['term', 'monthly', 'dates']

export type Period = 'month' | 'year'
export const PERIODS: readonly Period[] = ['month', 'year']

/** Address the cancellation goes to (same shape as root / lettere-ch). */
export interface Address {
  name: string
  line2: string
  street: string
  buildingNumber: string
  postalCode: string
  town: string
  country: string
}

export interface Contract {
  id: string
  name: string
  category: Category
  /** Contract, policy or customer number. */
  number: string
  /** Name the contract is in. */
  holder: string
  recipient: Address
  rule: Rule
  /** yyyy-mm-dd, end of the current term (rule 'term'). */
  termEnd: string
  renewMonths: number
  /** "MM-DD" (rule 'dates'). */
  dates: string[]
  noticeMonths: number
  cost: number | null
  per: Period
  note: string
  /** Set once the cancellation is sent: when, and the day the contract ends. */
  cancelled: { sent: string; ends: string } | null
  createdAt: number
}

export interface Settings {
  /** Show a contract under "soon" this many days before its deadline. */
  leadDays: number
  /** Days the post needs: the letter must arrive, not just leave. */
  mailDays: number
}

export const DEFAULT_SETTINGS: Settings = { leadDays: 30, mailDays: 5 }

export const EMPTY_ADDRESS: Address = { name: '', line2: '', street: '', buildingNumber: '', postalCode: '', town: '', country: 'CH' }

/** Defaults for each kind of contract. They are only a start: the contract decides. */
export const PRESETS: Record<Category, Pick<Contract, 'rule' | 'renewMonths' | 'dates' | 'noticeMonths' | 'per'>> = {
  // LaMal (basic health insurance): change insurer for 31 December, notice received by 30 November (art. 7 LAMal).
  lamal: { rule: 'dates', renewMonths: 12, dates: ['12-31'], noticeMonths: 1, per: 'month' },
  // Private insurance (LCA): usually yearly with 3 months' notice (art. 35a LCA).
  insurance: { rule: 'term', renewMonths: 12, dates: [], noticeMonths: 3, per: 'year' },
  // Flats: at least 3 months' notice (art. 266c CO) for the dates of the contract or of local custom.
  rent: { rule: 'dates', renewMonths: 12, dates: ['03-31', '06-30', '09-30'], noticeMonths: 3, per: 'month' },
  telecom: { rule: 'monthly', renewMonths: 12, dates: [], noticeMonths: 2, per: 'month' },
  subscription: { rule: 'term', renewMonths: 12, dates: [], noticeMonths: 1, per: 'year' },
  other: { rule: 'term', renewMonths: 12, dates: [], noticeMonths: 3, per: 'year' },
}
