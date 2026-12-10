import { useCallback, useEffect, useState } from 'react'
import { bool, clearApp, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { useUiLang } from '@root/useUiLang'
import { todayIso } from '@root/date'
import { BILL_KINDS, type Attachment, type Bill, type Person } from './types'
import { clearFiles, deleteFile } from './lib/files'

/** Bills and people in localStorage; attachments in IndexedDB (lib/files.ts). */

const APP = 'fatture-mediche'
const K = { people: storageKey(APP, 'people'), bills: storageKey(APP, 'bills') }
export const BACKUP_FORMAT = 'root/fatture-mediche backup'

export const newPerson = (name = ''): Person => ({ id: crypto.randomUUID(), name, type: 'adult', franchise: {} })

function parsePerson(v: unknown): Person | null {
  if (!isRecord(v)) return null
  const franchise: Record<string, number> = {}
  if (isRecord(v.franchise))
    for (const [y, f] of Object.entries(v.franchise)) if (/^\d{4}$/.test(y)) franchise[y] = num(f, 300, 0, 5000)
  return { id: str(v.id, 64) || crypto.randomUUID(), name: str(v.name, 60), type: oneOf(v.type, ['adult', 'child'] as const, 'adult'), franchise }
}

function parseAttachment(v: unknown): Attachment | null {
  if (!isRecord(v) || !str(v.id, 64)) return null
  return { id: str(v.id, 64), name: str(v.name, 200, 'file'), type: str(v.type, 100), size: num(v.size, 0, 0, 1e9) }
}

function parseBill(v: unknown): Bill | null {
  if (!isRecord(v)) return null
  const date = str(v.date, 10)
  const amount = num(v.amount, 0, 0, 1_000_000)
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || amount <= 0) return null
  return {
    id: str(v.id, 64) || crypto.randomUUID(),
    personId: str(v.personId, 64),
    date,
    provider: str(v.provider, 120),
    amount,
    kind: oneOf(v.kind, BILL_KINDS, 'garant'),
    paid: bool(v.paid),
    sent: bool(v.sent),
    reimbursed: v.reimbursed === null || v.reimbursed === undefined ? null : num(v.reimbursed, 0, 0, 1_000_000),
    note: str(v.note, 500),
    files: Array.isArray(v.files) ? v.files.slice(0, 10).map(parseAttachment).filter((a): a is Attachment => a !== null) : [],
  }
}

const parseList = <T,>(v: unknown, parse: (x: unknown) => T | null, max: number): T[] =>
  Array.isArray(v) ? v.slice(0, max).map(parse).filter((x): x is T => x !== null) : []

export function parseBackup(v: unknown): { people: Person[]; bills: Bill[] } | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  return { people: parseList(v.people, parsePerson, 20), bills: parseList(v.bills, parseBill, 5000) }
}

export function useFattureStore() {
  const [lang, setLang] = useUiLang()
  const [people, setPeople] = useState<Person[]>(() => {
    const list = parseList(readJson(K.people), parsePerson, 20)
    return list.length ? list : [newPerson()]
  })
  const [bills, setBills] = useState<Bill[]>(() => parseList(readJson(K.bills), parseBill, 5000))

  useEffect(() => {
    const id = setTimeout(() => writeJson(K.people, people), 300)
    return () => clearTimeout(id)
  }, [people])
  useEffect(() => {
    const id = setTimeout(() => writeJson(K.bills, bills), 300)
    return () => clearTimeout(id)
  }, [bills])

  const removeBill = useCallback((id: string) => {
    setBills((bs) => {
      for (const f of bs.find((b) => b.id === id)?.files ?? []) void deleteFile(f.id).catch(() => {})
      return bs.filter((b) => b.id !== id)
    })
  }, [])

  const exportBackup = useCallback(
    () => ({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), people, bills }),
    [people, bills],
  )
  const importBackup = useCallback((raw: unknown) => {
    const b = parseBackup(raw)
    if (!b) return false
    setPeople(b.people.length ? b.people : [newPerson()])
    setBills(b.bills)
    return true
  }, [])
  const clearAll = useCallback(async () => {
    clearApp(APP)
    await clearFiles().catch(() => {})
    setPeople([newPerson()])
    setBills([])
  }, [])

  return { lang, setLang, people, setPeople, bills, setBills, removeBill, exportBackup, importBackup, clearAll, today: todayIso() }
}
