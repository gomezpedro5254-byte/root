import type { Bill, Person, PersonType } from '../types'

/**
 * Swiss basic health insurance (LAMal / KVG), simplified:
 * the insured person pays the deductible (franchise) first, then 10 % of
 * the rest (Selbstbehalt) up to a yearly cap. Everything else is paid by
 * the insurer. Not modelled: hospital daily contribution, 20 % on some
 * original drugs, maternity exemptions.
 */

export const FRANCHISES: Record<PersonType, readonly number[]> = {
  adult: [300, 500, 1000, 1500, 2000, 2500],
  child: [0, 100, 200, 300, 400, 500, 600],
}
export const DEFAULT_FRANCHISE: Record<PersonType, number> = { adult: 300, child: 0 }
export const SHARE_CAP: Record<PersonType, number> = { adult: 700, child: 350 }
export const SHARE_RATE = 0.1

const round2 = (v: number) => Math.round(v * 100) / 100

export function franchiseFor(p: Person, year: string): number {
  if (p.franchise[year] !== undefined) return p.franchise[year]!
  // Fall back to the most recent earlier year, then the default.
  const earlier = Object.keys(p.franchise)
    .filter((y) => y < year)
    .sort()
    .pop()
  return earlier ? p.franchise[earlier]! : DEFAULT_FRANCHISE[p.type]
}

export const yearOf = (iso: string) => iso.slice(0, 4)

/** Bills sorted the way the insurer counts them: by date, then by entry order. */
export function byDate(bills: Bill[]): Bill[] {
  return bills.map((b, i) => ({ b, i })).sort((x, y) => x.b.date.localeCompare(y.b.date) || x.i - y.i).map((x) => x.b)
}

/** Your share of each covered bill (deductible + 10 %), in date order. */
export function shares(person: Person, year: string, bills: Bill[]): Map<string, number> {
  let franchiseLeft = franchiseFor(person, year)
  let capLeft = SHARE_CAP[person.type]
  const out = new Map<string, number>()
  for (const b of byDate(bills.filter((x) => x.personId === person.id && yearOf(x.date) === year && x.kind !== 'out'))) {
    const fromFranchise = Math.min(b.amount, franchiseLeft)
    franchiseLeft -= fromFranchise
    const percent = Math.min(round2((b.amount - fromFranchise) * SHARE_RATE), capLeft)
    capLeft = round2(capLeft - percent)
    out.set(b.id, round2(fromFranchise + percent))
  }
  return out
}

export interface Summary {
  /** All bills of the year. */
  total: number
  /** Covered by basic insurance. */
  covered: number
  franchise: number
  franchiseUsed: number
  cap: number
  capUsed: number
  /** Deductible + 10 % (estimate). */
  share: number
  /** Not covered at all. */
  notCovered: number
  /** share + notCovered: what the year costs you, for the tax return. */
  outOfPocket: number
  /** Tiers garant: what the insurer should give back. */
  refundExpected: number
  refundReceived: number
  /** Tiers payant: your share, which the insurer will bill you. */
  payToInsurer: number
}

export function summarize(person: Person, year: string, bills: Bill[]): Summary {
  const mine = bills.filter((b) => b.personId === person.id && yearOf(b.date) === year)
  const s = shares(person, year, bills)
  const franchise = franchiseFor(person, year)
  let covered = 0
  let share = 0
  let notCovered = 0
  let refundExpected = 0
  let refundReceived = 0
  let payToInsurer = 0
  let franchiseUsed = 0
  let left = franchise
  for (const b of byDate(mine)) {
    if (b.kind === 'out') {
      notCovered += b.amount
      continue
    }
    const sh = s.get(b.id) ?? 0
    covered += b.amount
    share += sh
    const f = Math.min(b.amount, left)
    left -= f
    franchiseUsed += f
    if (b.kind === 'garant') {
      refundExpected += b.amount - sh
      refundReceived += b.reimbursed ?? 0
    } else payToInsurer += sh
  }
  return {
    total: round2(covered + notCovered),
    covered: round2(covered),
    franchise,
    franchiseUsed: round2(franchiseUsed),
    cap: SHARE_CAP[person.type],
    capUsed: round2(share - franchiseUsed),
    share: round2(share),
    notCovered: round2(notCovered),
    outOfPocket: round2(share + notCovered),
    refundExpected: round2(refundExpected),
    refundReceived: round2(refundReceived),
    payToInsurer: round2(payToInsurer),
  }
}

/** Accepts "120.50", "120,50", "1'234.50", "CHF 80". Returns null when not a positive amount. */
export function parseAmount(input: string): number | null {
  const s = input.replace(/chf/i, '').replace(/['’\s]/g, '').replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(s)) return null
  const v = Number(s)
  return v > 0 && v < 1_000_000 ? v : null
}

export function chf(v: number): string {
  const [i, d] = Math.abs(v).toFixed(2).split('.')
  return `${v < 0 ? '−' : ''}${i!.replace(/\B(?=(\d{3})+(?!\d))/g, '’')}.${d}`
}
