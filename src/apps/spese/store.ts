import { useCallback, useEffect, useState } from 'react'
import { clearApp, isRecord, num, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { useUiLang } from '@root/useUiLang'
import { parseDate } from './lib/dates'
import { CATEGORIES, EXPENSE_CATEGORIES, type Budgets, type Rule, type Tx } from './types'

/** Transactions, rules and budgets in localStorage (part of the root/ master backup). Everything read is validated. */

const APP = 'spese'
const K = { txs: storageKey(APP, 'txs'), rules: storageKey(APP, 'rules'), budgets: storageKey(APP, 'budgets') }
export const BACKUP_FORMAT = 'root/spese backup'
const MAX_TXS = 20_000
const MAX_RULES = 300

const id = (v: unknown) => str(v, 64).replace(/[^\w-]/g, '')
export const newId = () => crypto.randomUUID().replace(/-/g, '').slice(0, 16)

export function parseTx(v: unknown): Tx | null {
  if (!isRecord(v)) return null
  const date = parseDate(str(v.date, 10))
  const cents = Math.round(num(v.cents, 0, -1e11, 1e11))
  if (!date || !cents) return null
  return { id: id(v.id) || newId(), date, cents, text: str(v.text, 200), category: oneOf(v.category, CATEGORIES, cents > 0 ? 'entrate' : 'altro'), note: str(v.note, 300), hash: str(v.hash, 300) }
}

export function parseRule(v: unknown): Rule | null {
  if (!isRecord(v)) return null
  const match = str(v.match, 60).trim()
  if (!match) return null
  return { id: id(v.id) || newId(), match, category: oneOf(v.category, CATEGORIES, 'altro') }
}

export function parseBudgets(v: unknown): Budgets {
  const out: Budgets = {}
  if (!isRecord(v)) return out
  for (const c of EXPENSE_CATEGORIES) {
    const n = Math.round(num(v[c], -1, 0, 1e9))
    if (n > 0) out[c] = n
  }
  return out
}

const list = <T,>(v: unknown, max: number, parse: (x: unknown) => T | null): T[] =>
  Array.isArray(v) ? v.slice(0, max).map(parse).filter((x): x is T => x !== null) : []

export function parseBackup(v: unknown): { txs: Tx[]; rules: Rule[]; budgets: Budgets } | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  return { txs: list(v.txs, MAX_TXS, parseTx), rules: list(v.rules, MAX_RULES, parseRule), budgets: parseBudgets(v.budgets) }
}

function usePersisted<T>(key: string, parse: (v: unknown) => T, delay = 300) {
  const [value, setValue] = useState<T>(() => parse(readJson(key)))
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    const t = setTimeout(() => setFailed(!writeJson(key, value)), delay)
    return () => clearTimeout(t)
  }, [key, value, delay])
  useEffect(() => {
    const onStorage = (e: StorageEvent) => e.key === key && setValue(parse(readJson(key)))
    window.addEventListener('storage', onStorage)
    return () => window.removeEventListener('storage', onStorage)
  }, [key, parse])
  return [value, setValue, failed] as const
}

const parseTxs = (v: unknown) => list(v, MAX_TXS, parseTx)
const parseRules = (v: unknown) => list(v, MAX_RULES, parseRule)

export function useSpeseStore() {
  const [lang, setLang] = useUiLang()
  const [txs, setTxs, txsFailed] = usePersisted(K.txs, parseTxs)
  const [rules, setRules] = usePersisted(K.rules, parseRules)
  const [budgets, setBudgets] = usePersisted(K.budgets, parseBudgets)

  const exportBackup = useCallback(() => ({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), txs, rules, budgets }), [txs, rules, budgets])
  const importBackup = useCallback(
    (raw: unknown) => {
      const b = parseBackup(raw)
      if (!b) return false
      setTxs(b.txs)
      setRules(b.rules)
      setBudgets(b.budgets)
      return true
    },
    [setTxs, setRules, setBudgets],
  )
  const clearAll = useCallback(() => {
    clearApp(APP)
    setTxs([])
    setRules([])
    setBudgets({})
  }, [setTxs, setRules, setBudgets])

  return { lang, setLang, saveFailed: txsFailed, txs, setTxs, rules, setRules, budgets, setBudgets, exportBackup, importBackup, clearAll }
}
