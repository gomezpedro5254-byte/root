import type { Alarm, Data, Day, Kid, MoveType } from '../types'
import { emptyDay } from '../types'
import { addDays, toMin, toTime, weekday } from './time'

/** One row of a day's agenda: a habitual movement (r:) or a one-day change (x:). */
export interface Item {
  key: string
  kid: Kid | null
  time: string
  base: string // habitual time
  type: MoveType
  note: string
  cancelled: boolean
  extra: boolean
}

export const dayOf = (d: Data, date: string): Day => d.days[date] ?? emptyDay()

export function pausedOn(k: Kid, date: string): boolean {
  return k.pauses.some(([a, b]) => date >= a && (!b || date <= b))
}

/**
 * Builds a day from each kid's routine plus that day's changes.
 * `billing` respects pauses by date (a pause today does not erase past hours).
 */
export function itemsFor(d: Data, date: string, billing = false): Item[] {
  const wd = weekday(date)
  const day = dayOf(d, date)
  const out: Item[] = []
  for (const k of d.kids) {
    if (!k.days.includes(wd)) continue
    if (billing ? pausedOn(k, date) : k.paused) continue
    for (const m of k.moves) {
      if (!m.days.includes(wd)) continue
      const o = day.ov[m.id] ?? {}
      out.push({ key: `r:${m.id}`, kid: k, time: o.time ?? m.time, base: m.time, type: m.type, note: m.note, cancelled: !!o.cancel, extra: false })
    }
  }
  for (const x of day.extras) {
    const kid = d.kids.find((k) => k.id === x.kidId) ?? null
    if (billing && kid && pausedOn(kid, date)) continue
    out.push({ key: `x:${x.id}`, kid, time: x.time, base: x.time, type: x.type, note: x.note, cancelled: false, extra: true })
  }
  return out.sort((a, b) => toMin(a.time) - toMin(b.time) || (a.kid?.name ?? '').localeCompare(b.kid?.name ?? ''))
}

/**
 * Which movements start or end a stretch of time with the child.
 * Everything else (park, lunch at home, therapy…) happens during care.
 */
const ROLE: Partial<Record<MoveType, 'start' | 'end'>> = {
  arrivo: 'start',
  pranzo: 'start',
  uscitaAsilo: 'start',
  uscitaScuola: 'start',
  scuola: 'end',
  asilo: 'end',
  ritorno: 'end',
  consegna: 'end',
  casa: 'end',
}

/** Minutes of care of one kid on one day, as [start, end] blocks. */
export function careBlocks(d: Data, k: Kid, date: string): [number, number][] {
  const items = itemsFor(d, date, true).filter((i) => i.kid?.id === k.id && !i.cancelled)
  const out: [number, number][] = []
  let open: number | null = null
  let last = 0
  for (const it of items) {
    const t = toMin(it.time)
    const role = ROLE[it.type] ?? 'mid'
    if (role === 'end') {
      if (open !== null && t > open) out.push([open, t])
      // A drop-off with no pick-up before it (e.g. kindergarten in the morning) counts as half an hour.
      else if (open === null && !(out.length && out[out.length - 1]![1] >= t - 30)) out.push([t - 30, t])
      open = null
    } else if (open === null) open = t
    last = t
  }
  if (open !== null && last > open) out.push([open, last])
  return out
}

export const blocksMins = (bl: [number, number][]) => bl.reduce((s, [a, b]) => s + b - a, 0)
export const blocksText = (bl: [number, number][]) => bl.map(([a, b]) => `${toTime(a)}–${toTime(b)}`).join(', ')

export interface AutoDay {
  date: string
  mins: number
  blocks: [number, number][]
}

/** Unpaid hours from the agenda, day by day, up to now (rounded down to the half hour). */
export function autoDetail(d: Data, k: Kid, today: string, nowMin: number): AutoDay[] {
  if (!k.auto) return []
  const nowH = Math.floor(nowMin / 30) * 30
  const pt = k.paidTo
  let date = k.autoFrom || today
  if (pt && pt.d > date) date = pt.d
  const out: AutoDay[] = []
  for (let guard = 0; date <= today && guard < 800; date = addDays(date, 1), guard++) {
    const lo = pt && pt.d === date ? pt.m : -1
    const hi = date === today ? nowH : Infinity
    const used: [number, number][] = []
    for (const [a, b] of careBlocks(d, k, date)) {
      const a2 = Math.max(a, lo)
      const b2 = Math.min(b, hi)
      if (b2 > a2) used.push([a2, b2])
    }
    const mins = blocksMins(used)
    if (mins) out.push({ date, mins, blocks: used })
  }
  return out
}

export const manualMins = (d: Data, kidId: string) => d.hours.filter((h) => h.kidId === kidId && !h.paid).reduce((s, h) => s + h.mins, 0)

export function pendingMins(d: Data, k: Kid, today: string, nowMin: number): number {
  return Math.max(0, manualMins(d, k.id) + autoDetail(d, k, today, nowMin).reduce((s, x) => s + x.mins, 0))
}

export const amountFor = (k: Kid, mins: number) => (k.rate ? Math.round((mins / 60) * k.rate * 100) / 100 : 0)

/** Marks everything owed by a kid as paid, up to now. */
export function pay(d: Data, kidId: string, today: string, nowMin: number, payId: string, ts: number): Data {
  const k = d.kids.find((x) => x.id === kidId)
  if (!k) return d
  const mins = pendingMins(d, k, today, nowMin)
  if (!mins) return d
  return {
    ...d,
    kids: d.kids.map((x) => (x.id === kidId ? { ...x, paidTo: { d: today, m: Math.floor(nowMin / 30) * 30 } } : x)),
    hours: d.hours.map((h) => (h.kidId === kidId && !h.paid ? { ...h, paid: true, payId } : h)),
    payments: [...d.payments, { id: payId, kidId, mins, amount: amountFor(k, mins), rate: k.rate ?? 0, ts, prev: k.paidTo }],
  }
}

/** The last payment of a kid, which can be undone. */
export const lastPayment = (d: Data, kidId: string) => d.payments.filter((p) => p.kidId === kidId).sort((a, b) => b.ts - a.ts)[0] ?? null

/** Undoes a kid's last payment: hours and agenda time are owed again. */
export function undoPay(d: Data, payId: string): Data {
  const p = d.payments.find((x) => x.id === payId)
  if (!p || lastPayment(d, p.kidId)?.id !== payId) return d
  return {
    ...d,
    kids: d.kids.map((k) => (k.id === p.kidId ? { ...k, paidTo: p.prev } : k)),
    hours: d.hours.map((h) => (h.payId === payId ? { ...h, paid: false, payId: undefined } : h)),
    payments: d.payments.filter((x) => x.id !== payId),
  }
}

/** When an alarm rings and what it says (null when its movement is gone or skipped). */
export function alarmTime(a: Alarm, items: Item[]): { time: string; base: string; item: Item | null } | null {
  if (a.ref) {
    const it = items.find((i) => i.key === a.ref)
    if (!it || it.cancelled) return null
    const base = toTime(Math.max(0, toMin(it.time) - (a.off ?? 0)))
    return { time: a.snooze ?? base, base, item: it }
  }
  const base = a.time ?? '08:00'
  return { time: a.snooze ?? base, base, item: null }
}

/** True when a time of a given day has already passed. */
export function isPast(date: string, time: string, today: string, nowMin: number): boolean {
  if (date < today) return true
  if (date > today) return false
  return toMin(time) <= nowMin
}

/** Changes one day (created when missing). */
export function withDay(d: Data, date: string, fn: (day: Day) => Day): Data {
  return { ...d, days: { ...d.days, [date]: fn(dayOf(d, date)) } }
}
