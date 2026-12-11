import { useCallback, useEffect, useState } from 'react'
import { clearApp, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { useUiLang } from '@root/useUiLang'
import { isIso, isMonthDay } from './lib/dates'
import { CATEGORIES, DEFAULT_SETTINGS, EMPTY_ADDRESS, PERIODS, RULES, type Address, type Contract, type Settings } from './types'

/** Contracts and settings in localStorage (part of the root/ master backup). Everything read is validated. */

const APP = 'scadenze'
const K = { contracts: storageKey(APP, 'contracts'), settings: storageKey(APP, 'settings') }
export const BACKUP_FORMAT = 'root/scadenze backup'
const MAX_CONTRACTS = 500

export function parseAddress(v: unknown): Address {
  const r = isRecord(v) ? v : {}
  return {
    name: str(r.name, 70),
    line2: str(r.line2, 70),
    street: str(r.street, 70),
    buildingNumber: str(r.buildingNumber, 16),
    postalCode: str(r.postalCode, 16),
    town: str(r.town, 35),
    country: (str(r.country, 2, 'CH').toUpperCase().replace(/[^A-Z]/g, '') || 'CH').slice(0, 2),
  }
}

export function parseContract(v: unknown): Contract | null {
  if (!isRecord(v)) return null
  const name = str(v.name, 80).trim()
  if (!name) return null
  const cancelled =
    isRecord(v.cancelled) && isIso(v.cancelled.sent) && isIso(v.cancelled.ends) ? { sent: v.cancelled.sent, ends: v.cancelled.ends } : null
  const cost = v.cost === null || v.cost === undefined || v.cost === '' ? null : Math.round(num(v.cost, 0, 0, 1_000_000) * 100) / 100
  return {
    id: str(v.id, 64).replace(/[^\w-]/g, '') || crypto.randomUUID(),
    name,
    category: oneOf(v.category, CATEGORIES, 'other'),
    number: str(v.number, 60),
    holder: str(v.holder, 70),
    recipient: parseAddress(v.recipient),
    rule: oneOf(v.rule, RULES, 'term'),
    termEnd: isIso(v.termEnd) ? v.termEnd : '',
    renewMonths: Math.round(num(v.renewMonths, 12, 0, 120)),
    dates: Array.isArray(v.dates) ? [...new Set(v.dates.filter(isMonthDay))].sort().slice(0, 12) : [],
    noticeMonths: Math.round(num(v.noticeMonths, 3, 0, 24)),
    cost,
    per: oneOf(v.per, PERIODS, 'year'),
    note: str(v.note, 500),
    cancelled,
    createdAt: num(v.createdAt, 0, 0, 1e14),
  }
}

export function parseSettings(v: unknown): Settings {
  const r = isRecord(v) ? v : {}
  return {
    leadDays: Math.round(num(r.leadDays, DEFAULT_SETTINGS.leadDays, 1, 365)),
    mailDays: Math.round(num(r.mailDays, DEFAULT_SETTINGS.mailDays, 0, 30)),
  }
}

export const parseContracts = (v: unknown): Contract[] =>
  Array.isArray(v) ? v.slice(0, MAX_CONTRACTS).map(parseContract).filter((c): c is Contract => c !== null) : []

export function parseBackup(v: unknown): { contracts: Contract[]; settings: Settings } | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  return { contracts: parseContracts(v.contracts), settings: parseSettings(v.settings) }
}

export function newContract(): Contract {
  return {
    id: crypto.randomUUID(),
    name: '',
    category: 'other',
    number: '',
    holder: '',
    recipient: { ...EMPTY_ADDRESS },
    rule: 'term',
    termEnd: '',
    renewMonths: 12,
    dates: [],
    noticeMonths: 3,
    cost: null,
    per: 'year',
    note: '',
    cancelled: null,
    createdAt: Date.now(),
  }
}

export function useScadenzeStore() {
  const [lang, setLang] = useUiLang()
  const [contracts, setContracts] = useState<Contract[]>(() => parseContracts(readJson(K.contracts)))
  const [settings, setSettings] = useState<Settings>(() => parseSettings(readJson(K.settings)))

  useEffect(() => {
    const id = setTimeout(() => writeJson(K.contracts, contracts), 300)
    return () => clearTimeout(id)
  }, [contracts])
  useEffect(() => {
    writeJson(K.settings, settings)
  }, [settings])

  // Another tab changed the data: follow it.
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key === K.contracts) setContracts(parseContracts(readJson(K.contracts)))
      if (e.key === K.settings) setSettings(parseSettings(readJson(K.settings)))
    }
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [])

  const save = useCallback((c: Contract) => setContracts((cs) => (cs.some((x) => x.id === c.id) ? cs.map((x) => (x.id === c.id ? c : x)) : [...cs, c])), [])
  const remove = useCallback((id: string) => setContracts((cs) => cs.filter((c) => c.id !== id)), [])
  const exportBackup = useCallback(
    () => ({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), contracts, settings }),
    [contracts, settings],
  )
  const importBackup = useCallback((raw: unknown) => {
    const b = parseBackup(raw)
    if (!b) return false
    setContracts(b.contracts)
    setSettings(b.settings)
    return true
  }, [])
  const clearAll = useCallback(() => {
    clearApp(APP)
    setContracts([])
    setSettings({ ...DEFAULT_SETTINGS })
  }, [])

  return { lang, setLang, contracts, setContracts, save, remove, settings, setSettings, exportBackup, importBackup, clearAll }
}
