import { useCallback, useEffect, useState } from 'react'
import { UI_LANGS, type UiLang } from '@root/i18n'
import { bool, clearApp, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { todayIso } from './lib/format'
import type { Address, BillDocument, DocKind, DocLang, Issuer, LineItem, ReferenceType } from './types'
import { VAT_RATES } from './types'

/**
 * State + local persistence for root / qr-bill.
 * Everything read from storage or an imported file goes through the
 * `parse*` functions below, which coerce types and clip lengths.
 */

const APP = 'qr-bill'
const K = {
  issuer: storageKey(APP, 'issuer'),
  draft: storageKey(APP, 'draft'),
  history: storageKey(APP, 'history'),
  lang: storageKey(APP, 'lang'),
}
const HISTORY_MAX = 50
export const BACKUP_FORMAT = 'root/qr-bill backup'
export const BACKUP_VERSION = 1

export function uid(): string {
  return crypto.randomUUID()
}

export const EMPTY_ADDRESS: Address = { name: '', street: '', buildingNumber: '', postalCode: '', town: '', country: 'CH' }

export const EMPTY_ISSUER: Issuer = { ...EMPTY_ADDRESS, email: '', phone: '', vatNumber: '', iban: '', currency: 'CHF' }

export function emptyItem(): LineItem {
  return { id: uid(), description: '', quantity: 1, unitPrice: 0, vatRate: 8.1 }
}

export function newDocument(kind: DocKind = 'invoice', lang: DocLang = 'it'): BillDocument {
  const year = new Date().getFullYear()
  return {
    id: uid(),
    kind,
    number: `${year}-001`,
    date: todayIso(),
    termDays: 30,
    noDueDate: false,
    customer: { ...EMPTY_ADDRESS },
    customerRef: '',
    items: [emptyItem()],
    vatEnabled: false,
    round5: true,
    notes: '',
    conditions: '',
    referenceType: 'SCOR',
    customReference: '',
    message: '',
    lang,
    updatedAt: Date.now(),
  }
}

// ---------------------------------------------------------------- parsing

function parseAddress(v: unknown): Address {
  const r = isRecord(v) ? v : {}
  return {
    name: str(r.name, 70),
    street: str(r.street, 70),
    buildingNumber: str(r.buildingNumber, 16),
    postalCode: str(r.postalCode, 16),
    town: str(r.town, 35),
    country: str(r.country, 2, 'CH').toUpperCase(),
  }
}

export function parseIssuer(v: unknown): Issuer {
  const r = isRecord(v) ? v : {}
  return {
    ...parseAddress(r),
    email: str(r.email, 120),
    phone: str(r.phone, 40),
    vatNumber: str(r.vatNumber, 40),
    iban: str(r.iban, 40),
    currency: oneOf(r.currency, ['CHF', 'EUR'] as const, 'CHF'),
  }
}

function parseItem(v: unknown): LineItem {
  const r = isRecord(v) ? v : {}
  return {
    id: str(r.id, 64) || uid(),
    description: str(r.description, 500),
    quantity: num(r.quantity, 1, -1e6, 1e6),
    unitPrice: num(r.unitPrice, 0, -1e9, 1e9),
    vatRate: oneOf(r.vatRate, VAT_RATES, 0),
  }
}

export function parseDocument(v: unknown): BillDocument | null {
  if (!isRecord(v)) return null
  const items = Array.isArray(v.items) ? v.items.slice(0, 200).map(parseItem) : []
  return {
    id: str(v.id, 64) || uid(),
    kind: oneOf(v.kind, ['quote', 'invoice'] as const, 'invoice'),
    number: str(v.number, 40),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(v.date, 10)) ? str(v.date, 10) : todayIso(),
    termDays: Math.round(num(v.termDays, 30, 0, 3650)),
    noDueDate: bool(v.noDueDate),
    customer: parseAddress(v.customer),
    customerRef: str(v.customerRef, 35),
    items: items.length ? items : [emptyItem()],
    vatEnabled: bool(v.vatEnabled),
    round5: bool(v.round5, true),
    notes: str(v.notes, 2000),
    conditions: str(v.conditions, 2000),
    referenceType: oneOf(v.referenceType, ['QRR', 'SCOR', 'NON'] as const satisfies readonly ReferenceType[], 'SCOR'),
    customReference: str(v.customReference, 40),
    message: str(v.message, 140),
    lang: oneOf(v.lang, ['it', 'de', 'fr', 'en'] as const, 'it'),
    updatedAt: num(v.updatedAt, Date.now()),
  }
}

function parseHistory(v: unknown): BillDocument[] {
  if (!Array.isArray(v)) return []
  return v
    .slice(0, HISTORY_MAX)
    .map(parseDocument)
    .filter((d): d is BillDocument => d !== null)
}

export interface Backup {
  format: typeof BACKUP_FORMAT
  version: number
  exportedAt: string
  issuer: Issuer
  history: BillDocument[]
  draft: BillDocument
}

export function parseBackup(v: unknown): Omit<Backup, 'format' | 'version' | 'exportedAt'> | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  const draft = parseDocument(v.draft)
  return {
    issuer: parseIssuer(v.issuer),
    history: parseHistory(v.history),
    draft: draft ?? newDocument(),
  }
}

// ---------------------------------------------------------------- hook

function initialLang(): UiLang {
  const saved = readJson(K.lang)
  return oneOf(saved, UI_LANGS, 'it')
}

export function useQrBillStore() {
  const [issuer, setIssuer] = useState<Issuer>(() => parseIssuer(readJson(K.issuer) ?? EMPTY_ISSUER))
  const [doc, setDoc] = useState<BillDocument>(() => parseDocument(readJson(K.draft)) ?? newDocument())
  const [history, setHistory] = useState<BillDocument[]>(() => parseHistory(readJson(K.history)))
  const [lang, setLang] = useState<UiLang>(initialLang)

  // Autosave (debounced) — local only.
  useEffect(() => {
    const id = setTimeout(() => writeJson(K.issuer, issuer), 300)
    return () => clearTimeout(id)
  }, [issuer])
  useEffect(() => {
    const id = setTimeout(() => writeJson(K.draft, doc), 300)
    return () => clearTimeout(id)
  }, [doc])
  useEffect(() => {
    writeJson(K.history, history)
  }, [history])
  useEffect(() => {
    writeJson(K.lang, lang)
    document.documentElement.lang = lang
  }, [lang])

  const saveToHistory = useCallback((d: BillDocument) => {
    const stamped = { ...d, updatedAt: Date.now() }
    setHistory((h) => [stamped, ...h.filter((x) => x.id !== d.id)].slice(0, HISTORY_MAX))
  }, [])

  const removeFromHistory = useCallback((id: string) => setHistory((h) => h.filter((x) => x.id !== id)), [])

  const exportBackup = useCallback(
    (): Backup => ({
      format: BACKUP_FORMAT,
      version: BACKUP_VERSION,
      exportedAt: new Date().toISOString(),
      issuer,
      history,
      draft: doc,
    }),
    [issuer, history, doc],
  )

  const importBackup = useCallback((raw: unknown): boolean => {
    const b = parseBackup(raw)
    if (!b) return false
    setIssuer(b.issuer)
    setHistory(b.history)
    setDoc(b.draft)
    return true
  }, [])

  const clearAll = useCallback(() => {
    clearApp(APP)
    setIssuer({ ...EMPTY_ISSUER })
    setHistory([])
    setDoc(newDocument('invoice'))
  }, [])

  return {
    issuer,
    setIssuer,
    doc,
    setDoc,
    history,
    saveToHistory,
    removeFromHistory,
    lang,
    setLang,
    exportBackup,
    importBackup,
    clearAll,
  }
}
