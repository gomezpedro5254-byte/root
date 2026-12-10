import { useCallback, useEffect, useRef, useState } from 'react'
import { bool, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { isIsoDate } from './lib/dates'
import {
  CHANNELS,
  emptyData,
  PAYMENTS,
  STOCK,
  UNITS,
  type AppConfig,
  type Data,
  type Fornitore,
  type Giorno,
  type ListaItem,
  type Pizza,
  type Prodotto,
  type Spesa,
} from './types'

/**
 * Everything lives in this browser's localStorage under root/cuaderno/data,
 * so it is also part of the root/ master backup. The app's own copy uses the
 * original Cuaderno format: {app:'cuaderno', v:2, date, data}.
 */

export const DATA_KEY = storageKey('cuaderno', 'data')
const MAX = { name: 80, note: 500, ocr: 1500, items: 5000 }

const id = (v: unknown) => str(v, 64).replace(/[^\w-]/g, '')
const money = (v: unknown) => Math.round(num(v, 0, 0, 1e7) * 100) / 100
const flag = (v: unknown) => (v === true ? true : undefined)

function giorno(v: unknown, key: string): Giorno | null {
  if (!isRecord(v)) return null
  const date = isIsoDate(v.date) ? v.date : key
  if (!isIsoDate(date)) return null
  const pizze: Record<string, number> = {}
  if (isRecord(v.pizze)) for (const [k, n] of Object.entries(v.pizze)) if (id(k)) pizze[id(k)] = Math.round(num(n, 0, 0, 1e5))
  return {
    id: date,
    date,
    locale: money(v.locale),
    asporto: money(v.asporto),
    contanti: money(v.contanti),
    pizze,
    chiuso: bool(v.chiuso),
    ocr: str(v.ocr, MAX.ocr) || undefined,
    demo: flag(v.demo),
    ts: num(v.ts, 0, 0, 1e14),
  }
}

function spesa(v: unknown, key: string): Spesa | null {
  if (!isRecord(v) || !isIsoDate(v.date)) return null
  const pagamento = oneOf(v.pagamento, PAYMENTS, 'contanti')
  return {
    id: id(v.id) || key,
    date: v.date,
    fornitoreId: id(v.fornitoreId),
    fornitoreNome: str(v.fornitoreNome, MAX.name) || undefined,
    importo: money(v.importo),
    pagamento,
    nota: str(v.nota, MAX.note),
    scadenza: pagamento === 'fattura' && isIsoDate(v.scadenza) ? v.scadenza : '',
    pagata: bool(v.pagata),
    pagataIl: isIsoDate(v.pagataIl) ? v.pagataIl : undefined,
    ocr: str(v.ocr, MAX.ocr) || undefined,
    demo: flag(v.demo),
    ts: num(v.ts, 0, 0, 1e14),
  }
}

function fornitore(v: unknown, key: string): Fornitore | null {
  if (!isRecord(v) || !str(v.nome, MAX.name).trim()) return null
  const g = v.giorno === '' || v.giorno == null ? '' : Math.round(num(v.giorno, -1))
  return {
    id: id(v.id) || key,
    nome: str(v.nome, MAX.name).trim(),
    canale: oneOf(v.canale, CHANNELS, 'telefono'),
    contatto: str(v.contatto, 120),
    giorno: g === '' || g < 0 || g > 6 ? '' : g,
    pagamento: oneOf(v.pagamento, ['contanti', 'fattura'] as const, 'contanti'),
    demo: flag(v.demo),
  }
}

function prodotto(v: unknown, key: string): Prodotto | null {
  if (!isRecord(v) || !str(v.nome, MAX.name).trim()) return null
  return {
    id: id(v.id) || key,
    nome: str(v.nome, MAX.name).trim(),
    unita: oneOf(v.unita, UNITS, 'kg'),
    prezzo: Math.round(num(v.prezzo, 0, 0, 1e6) * 10000) / 10000,
    fornitoreId: id(v.fornitoreId),
    stato: oneOf(v.stato, STOCK, 'ok'),
    demo: flag(v.demo),
  }
}

function pizza(v: unknown, key: string): Pizza | null {
  if (!isRecord(v) || !str(v.nome, MAX.name).trim()) return null
  const ingredienti = (Array.isArray(v.ingredienti) ? v.ingredienti : [])
    .slice(0, 60)
    .filter(isRecord)
    .map((i) => ({ prodottoId: id(i.prodottoId), qta: num(i.qta, 0, 0, 1e6) }))
    .filter((i) => i.prodottoId)
  return { id: id(v.id) || key, nome: str(v.nome, MAX.name).trim(), prezzo: money(v.prezzo), ingredienti, demo: flag(v.demo) }
}

function lista(v: unknown, key: string): ListaItem | null {
  if (!isRecord(v) || !str(v.testo, 200).trim()) return null
  return { id: id(v.id) || key, testo: str(v.testo, 200).trim(), fornitoreId: id(v.fornitoreId), demo: flag(v.demo) }
}

function collection<T extends { id: string }>(v: unknown, parse: (x: unknown, key: string) => T | null): Record<string, T> {
  const out: Record<string, T> = {}
  if (!isRecord(v)) return out
  for (const [k, x] of Object.entries(v).slice(0, MAX.items)) {
    const key = id(k)
    if (!key) continue
    const item = parse(x, key)
    if (item) out[item.id] = item
  }
  return out
}

export function parseData(v: unknown): Data {
  if (!isRecord(v)) return emptyData()
  const giorni: Record<string, Giorno> = {}
  if (isRecord(v.giorni))
    for (const [k, x] of Object.entries(v.giorni).slice(0, MAX.items)) {
      const g = giorno(x, k)
      if (g) giorni[g.date] = g
    }
  const c = isRecord(v.config) && isRecord(v.config.app) ? v.config.app : null
  const app: AppConfig | undefined = c
    ? {
        nome: str(c.nome, MAX.name),
        chiusura: (Array.isArray(c.chiusura) ? c.chiusura : []).map((x) => Math.round(num(x, -1))).filter((x, i, a) => x >= 0 && x <= 6 && a.indexOf(x) === i),
        avviato: bool(c.avviato),
      }
    : undefined
  return {
    giorni,
    spese: collection(v.spese, spesa),
    fornitori: collection(v.fornitori, fornitore),
    prodotti: collection(v.prodotti, prodotto),
    pizze: collection(v.pizze, pizza),
    lista: collection(v.lista, lista),
    config: app ? { app } : {},
  }
}

/** Backup file of this app (same format as the original Cuaderno). */
export const backupJson = (d: Data, today: string) => JSON.stringify({ app: 'cuaderno', v: 2, date: today, data: d })

/** Accepts this app's copies and the original Cuaderno's. Throws 'bad-file'. */
export function parseBackup(v: unknown): Data {
  if (!isRecord(v) || v.app !== 'cuaderno' || !isRecord(v.data)) throw new Error('bad-file')
  return parseData(v.data)
}

export function newId(): string {
  return crypto.randomUUID().replace(/-/g, '').slice(0, 16)
}

/** The app's data, saved on every change; follows other tabs. */
export function useCuaderno() {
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

/** Small immutable helpers for one collection. */
export function put<K extends Exclude<keyof Data, 'config'>>(d: Data, k: K, item: Data[K][string]): Data {
  return { ...d, [k]: { ...d[k], [(item as { id: string }).id]: item } }
}
export function del<K extends Exclude<keyof Data, 'config'>>(d: Data, k: K, itemId: string): Data {
  const next = { ...d[k] }
  delete next[itemId]
  return { ...d, [k]: next }
}
