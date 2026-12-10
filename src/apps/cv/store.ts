import { useCallback, useEffect, useState } from 'react'
import { bool, clearApp, isRecord, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { useUiLang } from '@root/useUiLang'
import { CV_LANGS, CV_TEMPLATES, type Cv, type CvEntry, type CvLang, type CvLanguage } from './types'

/** State + local persistence for root / cv. Everything stays in this browser. */

const APP = 'cv'
const K = { draft: storageKey(APP, 'draft') }
export const BACKUP_FORMAT = 'root/cv backup'
const MAX_PHOTO = 400_000

export const newEntry = (): CvEntry => ({ id: crypto.randomUUID(), title: '', org: '', place: '', from: '', to: '', text: '' })
export const newLanguage = (): CvLanguage => ({ id: crypto.randomUUID(), name: '', level: '' })

export function emptyCv(lang: CvLang = 'it'): Cv {
  return {
    lang,
    template: 'classic',
    accent: true,
    name: '',
    headline: '',
    email: '',
    phone: '',
    address: '',
    website: '',
    personal: '',
    photo: '',
    summary: '',
    experience: [newEntry()],
    projects: [],
    education: [newEntry()],
    skills: '',
    languages: [newLanguage()],
    extra: '',
    updatedAt: Date.now(),
  }
}

function parseEntry(v: unknown): CvEntry {
  const r = isRecord(v) ? v : {}
  return {
    id: str(r.id, 64) || crypto.randomUUID(),
    title: str(r.title, 160),
    org: str(r.org, 160),
    place: str(r.place, 160),
    from: str(r.from, 20),
    to: str(r.to, 20),
    text: str(r.text, 4000),
  }
}

function list<T>(v: unknown, parse: (x: unknown) => T, max: number): T[] {
  return Array.isArray(v) ? v.slice(0, max).map(parse) : []
}

export function parseCv(v: unknown): Cv | null {
  if (!isRecord(v)) return null
  const photo = str(v.photo, MAX_PHOTO)
  return {
    lang: oneOf(v.lang, CV_LANGS, 'it'),
    template: oneOf(v.template, CV_TEMPLATES, 'classic'),
    accent: bool(v.accent, true),
    name: str(v.name, 100),
    headline: str(v.headline, 160),
    email: str(v.email, 120),
    phone: str(v.phone, 40),
    address: str(v.address, 200),
    website: str(v.website, 160),
    personal: str(v.personal, 600),
    photo: /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(photo) ? photo : '',
    summary: str(v.summary, 2000),
    experience: list(v.experience, parseEntry, 30),
    projects: list(v.projects, parseEntry, 20),
    education: list(v.education, parseEntry, 20),
    skills: str(v.skills, 2000),
    languages: list(v.languages, (x) => {
      const r = isRecord(x) ? x : {}
      return { id: str(r.id, 64) || crypto.randomUUID(), name: str(r.name, 60), level: str(r.level, 80) }
    }, 15),
    extra: str(v.extra, 3000),
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : Date.now(),
  }
}

export function parseBackup(v: unknown): Cv | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  return parseCv(v.cv)
}

export function useCvStore() {
  const [lang, setLang] = useUiLang()
  const [cv, setCv] = useState<Cv>(() => parseCv(readJson(K.draft)) ?? emptyCv(lang))

  useEffect(() => {
    const id = setTimeout(() => writeJson(K.draft, cv), 300)
    return () => clearTimeout(id)
  }, [cv])

  const exportBackup = useCallback(() => ({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), cv }), [cv])
  const importBackup = useCallback((raw: unknown) => {
    const c = parseBackup(raw)
    if (c) setCv(c)
    return c !== null
  }, [])
  const clearAll = useCallback(() => {
    clearApp(APP)
    setCv(emptyCv(lang))
  }, [lang])

  return { lang, setLang, cv, setCv, exportBackup, importBackup, clearAll }
}
