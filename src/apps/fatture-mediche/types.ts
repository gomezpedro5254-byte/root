/**
 * garant: you pay the doctor and ask the insurer for the money back (Tiers garant).
 * payant: the insurer pays the provider, then bills you your share (Tiers payant, pharmacies, hospitals).
 * out: not covered by basic insurance (dentist, glasses, complementary only…).
 */
export type BillKind = 'garant' | 'payant' | 'out'
export const BILL_KINDS: readonly BillKind[] = ['garant', 'payant', 'out']

export type PersonType = 'adult' | 'child'

export interface Person {
  id: string
  name: string
  type: PersonType
  /** Deductible chosen with the insurer, per calendar year. */
  franchise: Record<string, number>
}

export interface Attachment {
  id: string
  name: string
  type: string
  size: number
}

export interface Bill {
  id: string
  personId: string
  /** ISO date of the treatment / bill. */
  date: string
  provider: string
  /** CHF. */
  amount: number
  kind: BillKind
  paid: boolean
  sent: boolean
  /** CHF received back from the insurer (garant), or null while waiting. */
  reimbursed: number | null
  note: string
  files: Attachment[]
}
