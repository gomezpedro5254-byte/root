import { useCallback, useEffect, useRef, useState } from 'react'
import { bool, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { isIsoDate, isTime, snap } from './lib/time'
import { emptyData, MOVE_TYPES, REASONS, type Alarm, type Data, type Day, type Extra, type Hour, type Kid, type Move, type Note, type Override, type Payment } from './types'

/**
 * root / agenda keeps its data in localStorage under root/agenda/data (so it is
 * part of the root/ master backup); note images live in IndexedDB (lib/files.ts).
 * Everything read from storage or from a file is validated field by field.
 */

export const DATA_KEY = storageKey('agenda', 'data')
const MAX = { name: 40, note: 120, text: 500, items: 5000, kids: 40, moves: 60 }

const id = (v: unknown) => str(v, 40).replace(/[^\w-]/g, '')
const days = (v: unknown) => (Array.isArray(v) ? [...new Set(v.map((x) => Math.round(num(x, -1))).filter((x) => x >= 0 && x <= 6))] : [])
const time = (v: unknown) => (isTime(v) ? snap(v) : undefined)
const anyTime = (v: unknown) => (isTime(v) ? v : undefined)

const paidTo = (v: unknown) => (isRecord(v) && isIsoDate(v.d) ? { d: v.d, m: Math.round(num(v.m, 0, 0, 1440)) } : null)

function move(v: unknown): Move | null {
  if (!isRecord(v) || !id(v.id)) return null
  return { id: id(v.id), days: days(v.days), time: time(v.time) ?? '08:00', type: oneOf(v.type, MOVE_TYPES, 'altro'), note: str(v.note, MAX.note) }
}

function kid(v: unknown): Kid | null {
  if (!isRecord(v) || !id(v.id) || !str(v.name, MAX.name).trim()) return null
  const rate = v.rate === null || v.rate === undefined || v.rate === '' ? null : num(v.rate, 0, 0, 10_000)
  const pauses = (Array.isArray(v.pauses) ? v.pauses : [])
    .slice(0, 200)
    .filter((p): p is unknown[] => Array.isArray(p) && isIsoDate(p[0]))
    .map((p): [string, string | null] => [p[0] as string, isIsoDate(p[1]) ? p[1] : null])
  const pt = paidTo(v.paidTo)
  return {
    id: id(v.id),
    name: str(v.name, MAX.name).trim(),
    rate,
    days: days(v.days),
    paused: bool(v.paused),
    pauses,
    auto: bool(v.auto, true),
    autoFrom: isIsoDate(v.autoFrom) ? v.autoFrom : '',
    paidTo: pt,
    moves: (Array.isArray(v.moves) ? v.moves : []).slice(0, MAX.moves).map(move).filter((m): m is Move => !!m),
  }
}

function day(v: unknown): Day | null {
  if (!isRecord(v)) return null
  const ov: Record<string, Override> = {}
  if (isRecord(v.ov))
    for (const [k, o] of Object.entries(v.ov).slice(0, 200)) {
      if (!id(k) || !isRecord(o)) continue
      const x: Override = {}
      const t = time(o.time)
      if (t) x.time = t
      if (o.cancel === true) x.cancel = true
      if (x.time || x.cancel) ov[id(k)] = x
    }
  const extras: Extra[] = (Array.isArray(v.extras) ? v.extras : [])
    .slice(0, 100)
    .filter(isRecord)
    .filter((x) => id(x.id))
    .map((x) => ({ id: id(x.id), kidId: id(x.kidId), time: time(x.time) ?? '08:00', type: oneOf(x.type, MOVE_TYPES, 'altro'), note: str(x.note, MAX.note) }))
  const done: Record<string, true> = {}
  if (isRecord(v.done)) for (const [k, x] of Object.entries(v.done).slice(0, 300)) if (x === true && /^[rx]:[\w-]{1,40}$/.test(k)) done[k] = true
  const alarms: Alarm[] = (Array.isArray(v.alarms) ? v.alarms : [])
    .slice(0, 100)
    .filter(isRecord)
    .filter((a) => id(a.id))
    .map((a) => {
      const x: Alarm = { id: id(a.id), fired: bool(a.fired) }
      if (typeof a.ref === 'string' && /^[rx]:[\w-]{1,40}$/.test(a.ref)) x.ref = a.ref
      if (x.ref) x.off = num(a.off, 0) === 30 ? 30 : 0
      else x.time = time(a.time) ?? '08:00'
      if (!x.ref) x.reason = oneOf(a.reason, REASONS, 'promemoria')
      if (id(a.noteId)) x.noteId = id(a.noteId)
      const s = anyTime(a.snooze)
      if (s) x.snooze = s
      return x
    })
  return { ov, extras, done, alarms }
}

function note(v: unknown): Note | null {
  if (!isRecord(v) || !id(v.id) || !isIsoDate(v.date)) return null
  return { id: id(v.id), date: v.date, kidId: id(v.kidId), text: str(v.text, MAX.text), src: oneOf(v.src, ['mano', 'foto'] as const, 'foto'), ts: num(v.ts, 0, 0, 1e14) }
}

function hour(v: unknown): Hour | null {
  if (!isRecord(v) || !id(v.id) || !id(v.kidId)) return null
  const mins = Math.round(num(v.mins, 0, -24 * 60, 24 * 60))
  if (!mins) return null
  const h: Hour = { id: id(v.id), kidId: id(v.kidId), mins, date: isIsoDate(v.date) ? v.date : '1970-01-01', ts: num(v.ts, 0, 0, 1e14), paid: bool(v.paid) }
  if (id(v.payId)) h.payId = id(v.payId)
  return h
}

function payment(v: unknown): Payment | null {
  if (!isRecord(v) || !id(v.id) || !id(v.kidId)) return null
  return { id: id(v.id), kidId: id(v.kidId), mins: Math.round(num(v.mins, 0, 0, 1e6)), amount: Math.round(num(v.amount, 0, 0, 1e7) * 100) / 100, rate: num(v.rate, 0, 0, 10_000), ts: num(v.ts, 0, 0, 1e14), prev: paidTo(v.prev) }
}

const list = <T,>(v: unknown, max: number, parse: (x: unknown) => T | null) => (Array.isArray(v) ? v.slice(0, max).map(parse).filter((x): x is T => x !== null) : [])

export function parseData(v: unknown): Data {
  const e = emptyData()
  if (!isRecord(v)) return e
  const daysOut: Record<string, Day> = {}
  if (isRecord(v.days))
    for (const [k, x] of Object.entries(v.days).slice(0, MAX.items)) {
      const dd = isIsoDate(k) ? day(x) : null
      if (dd) daysOut[k] = dd
    }
  const s = isRecord(v.settings) ? v.settings : {}
  return {
    kids: list(v.kids, MAX.kids, kid),
    days: daysOut,
    notes: list(v.notes, MAX.items, note),
    hours: list(v.hours, MAX.items * 4, hour),
    payments: list(v.payments, MAX.items, payment),
    settings: {
      sound: bool(s.sound, true),
      onboarded: bool(s.onboarded),
      lastBackup: s.lastBackup === null || s.lastBackup === undefined ? null : num(s.lastBackup, 0, 0, 1e14) || null,
    },
  }
}

export const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16)

/** The app's data, saved on every change; follows other tabs. */
export function useAgenda() {
  const [data, setData] = useState<Data>(() => parseData(readJson(DATA_KEY)))
  const [saveFailed, setSaveFailed] = useState(false)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) {
      first.current = false
      return
    }
    setSaveFailed(!writeJson(DATA_KEY, data))
  }, [data])

  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === DATA_KEY) setData(parseData(readJson(DATA_KEY)))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const update = useCallback((fn: (d: Data) => Data) => setData((d) => fn(d)), [])
  return { data, update, replace: setData, saveFailed }
}
