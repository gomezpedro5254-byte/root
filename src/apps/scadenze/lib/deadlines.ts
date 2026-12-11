import type { Contract, Settings } from '../types'
import { addDays, addMonths, daysBetween, monthEnd, onYear } from './dates'

/**
 * When a contract can end next and by when the cancellation must arrive.
 *
 * Swiss practice: a notice is valid only if the other side *receives* it before
 * the notice period starts. With N months' notice for an end on E, it must
 * arrive by E − N months (30.09 with 3 months → 30.06; LaMal 31.12 → 30.11).
 * It is not legal advice: the contract and the law decide.
 */

export const deadlineFor = (end: string, noticeMonths: number) => addMonths(end, -noticeMonths)

/** Candidate end dates, in order, from around `today` onwards. */
function* ends(c: Contract, today: string): Generator<string> {
  const year = Number(today.slice(0, 4))
  if (c.rule === 'term') {
    if (!c.termEnd) return
    let e = c.termEnd
    yield e
    if (c.renewMonths <= 0) return
    for (let i = 0; i < 1200; i++) yield (e = addMonths(e, c.renewMonths))
  } else if (c.rule === 'monthly') {
    let e = monthEnd(today)
    for (let i = 0; i < 400; i++, e = addMonths(e, 1)) yield e
  } else {
    const days = [...new Set(c.dates)].sort()
    if (!days.length) return
    for (let y = year; y <= year + 30; y++) for (const md of days) yield onYear(md, y)
  }
}

export interface Next {
  /** The day the contract would end. */
  end: string
  /** Last day the cancellation may arrive. */
  deadline: string
  /** Last day to post it (deadline − post days). */
  sendBy: string
  /** Days from today to the deadline (0 = today). */
  daysLeft: number
}

export type Status =
  | { kind: 'open'; next: Next; urgency: 'now' | 'soon' | 'later' }
  /** A term without renewal: it ends by itself. */
  | { kind: 'expires'; end: string }
  | { kind: 'cancelled'; ends: string }
  | { kind: 'ended'; ends: string }
  /** Not enough information (no term end or no dates). */
  | { kind: 'unknown' }

export function nextEnd(c: Contract, today: string, mailDays: number): Next | null {
  for (const end of ends(c, today)) {
    const deadline = deadlineFor(end, c.noticeMonths)
    if (deadline < today) continue
    return { end, deadline, sendBy: addDays(deadline, -mailDays), daysLeft: daysBetween(today, deadline) }
  }
  return null
}

export function statusOf(c: Contract, today: string, s: Settings): Status {
  if (c.cancelled) return c.cancelled.ends < today ? { kind: 'ended', ends: c.cancelled.ends } : { kind: 'cancelled', ends: c.cancelled.ends }
  if (c.rule === 'term' && c.renewMonths <= 0 && c.termEnd) {
    // Without renewal there is nothing to cancel: it simply ends.
    return c.termEnd < today ? { kind: 'ended', ends: c.termEnd } : { kind: 'expires', end: c.termEnd }
  }
  const next = nextEnd(c, today, s.mailDays)
  if (!next) return { kind: 'unknown' }
  const urgency = next.daysLeft <= s.mailDays ? 'now' : next.daysLeft <= s.leadDays ? 'soon' : 'later'
  return { kind: 'open', next, urgency }
}

/** Order for the list: urgent first, then by deadline; cancelled and ended last. */
export function sortKey(st: Status): string {
  switch (st.kind) {
    case 'open':
      return `0${st.next.deadline}`
    case 'expires':
      return `1${st.end}`
    case 'unknown':
      return '2'
    case 'cancelled':
      return `3${st.ends}`
    case 'ended':
      return `4${st.ends}`
  }
}

export const yearlyCost = (c: Contract) => (c.cost === null ? 0 : c.per === 'month' ? c.cost * 12 : c.cost)

/** What the active contracts cost in a year. */
export function totalYearly(list: Contract[], today: string): number {
  const sum = list.filter((c) => !c.cancelled || c.cancelled.ends >= today).reduce((s, c) => s + yearlyCost(c), 0)
  return Math.round(sum * 100) / 100
}
