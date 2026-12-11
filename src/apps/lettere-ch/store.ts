import { useCallback, useEffect, useState } from 'react'
import { bool, clearApp, isRecord, oneOf, readJson, storageKey, str, writeJson } from '@root/storage'
import { useUiLang } from '@root/useUiLang'
import { todayIso } from '@root/date'
import { getTemplate, LETTER_DEFAULTS } from './templates'
import { LETTER_LANGS, TEMPLATE_IDS, type Letter, type LetterLang, type Person, type TemplateId } from './types'

/** State + local persistence for root / lettere-ch. */

const APP = 'lettere'
const K = { sender: storageKey(APP, 'sender'), draft: storageKey(APP, 'draft'), handoff: storageKey(APP, 'handoff') }
export const BACKUP_FORMAT = 'root/lettere backup'
/** A letter prepared by another root/ tool (root / scadenze), see letterFromHandoff. */
export const HANDOFF_FORMAT = 'root/lettere handoff'
const HANDOFF_MAX_AGE = 15 * 60_000

export const EMPTY_PERSON: Person = { name: '', line2: '', street: '', buildingNumber: '', postalCode: '', town: '', country: 'CH' }

export function newLetter(lang: LetterLang = 'it', templateId: TemplateId = 'cancel-contract', sender?: Person): Letter {
  const tpl = getTemplate(templateId, lang)
  const d = LETTER_DEFAULTS[lang]
  return {
    id: crypto.randomUUID(),
    templateId,
    lang,
    recipient: { ...EMPTY_PERSON },
    registered: tpl.registered ?? false,
    place: sender?.town ?? '',
    date: todayIso(),
    subject: tpl.subject,
    salutation: d.salutation,
    body: tpl.body,
    closing: d.closing,
    signature: sender?.name ?? '',
    enclosures: '',
    updatedAt: Date.now(),
  }
}

/**
 * Switches the letter language. Texts the user has not edited (still equal to
 * the template / defaults of the old language) are translated; edited ones stay.
 */
export function switchLanguage(letter: Letter, lang: LetterLang): Letter {
  const oldTpl = getTemplate(letter.templateId, letter.lang)
  const newTpl = getTemplate(letter.templateId, lang)
  const oldD = LETTER_DEFAULTS[letter.lang]
  const newD = LETTER_DEFAULTS[lang]
  return {
    ...letter,
    lang,
    subject: letter.subject === oldTpl.subject ? newTpl.subject : letter.subject,
    body: letter.body === oldTpl.body ? newTpl.body : letter.body,
    salutation: letter.salutation === oldD.salutation ? newD.salutation : letter.salutation,
    closing: letter.closing === oldD.closing ? newD.closing : letter.closing,
  }
}

export function applyTemplate(letter: Letter, templateId: TemplateId): Letter {
  const tpl = getTemplate(templateId, letter.lang)
  return { ...letter, templateId, subject: tpl.subject, body: tpl.body, registered: tpl.registered ?? false }
}

/** True when subject/body are still the untouched template text (safe to replace). */
export function isPristine(letter: Letter): boolean {
  const tpl = getTemplate(letter.templateId, letter.lang)
  return letter.subject === tpl.subject && letter.body === tpl.body
}

// ---------------------------------------------------------------- parsing

export function parsePerson(v: unknown): Person {
  const r = isRecord(v) ? v : {}
  return {
    name: str(r.name, 70),
    line2: str(r.line2, 70),
    street: str(r.street, 70),
    buildingNumber: str(r.buildingNumber, 16),
    postalCode: str(r.postalCode, 16),
    town: str(r.town, 35),
    country: str(r.country, 2, 'CH').toUpperCase(),
  }
}

export function parseLetter(v: unknown): Letter | null {
  if (!isRecord(v)) return null
  return {
    id: str(v.id, 64) || crypto.randomUUID(),
    templateId: oneOf(v.templateId, TEMPLATE_IDS, 'free'),
    lang: oneOf(v.lang, LETTER_LANGS, 'it'),
    recipient: parsePerson(v.recipient),
    registered: bool(v.registered),
    place: str(v.place, 60),
    date: /^\d{4}-\d{2}-\d{2}$/.test(str(v.date, 10)) ? str(v.date, 10) : todayIso(),
    subject: str(v.subject, 300),
    salutation: str(v.salutation, 120),
    body: str(v.body, 20_000),
    closing: str(v.closing, 200),
    signature: str(v.signature, 120),
    enclosures: str(v.enclosures, 1000),
    updatedAt: typeof v.updatedAt === 'number' ? v.updatedAt : Date.now(),
  }
}

export function parseBackup(v: unknown): { sender: Person; letter: Letter } | null {
  if (!isRecord(v) || v.format !== BACKUP_FORMAT) return null
  return { sender: parsePerson(v.sender), letter: parseLetter(v.letter) ?? newLetter() }
}

// ---------------------------------------------------------------- hand-off

/** Placeholders of the cancellation templates that another tool can fill in. */
const FILL: Record<LetterLang, { number: string; name: string; date: string }> = {
  it: { number: '[numero contratto]', name: '[nome]', date: '[data]' },
  de: { number: '[Vertragsnummer]', name: '[Name]', date: '[Datum]' },
  fr: { number: '[numéro de contrat]', name: '[nom]', date: '[date]' },
  en: { number: '[contract number]', name: '[name]', date: '[date]' },
}

/**
 * Builds a new cancellation letter from what root / scadenze left in localStorage:
 * recipient, contract number, holder and end date. Validated like any import;
 * stale hand-offs (older than 15 minutes) are ignored.
 */
export function letterFromHandoff(v: unknown, sender: Person, now = Date.now()): Letter | null {
  if (!isRecord(v) || v.format !== HANDOFF_FORMAT || typeof v.ts !== 'number' || now - v.ts > HANDOFF_MAX_AGE || v.ts > now + 60_000) return null
  const templateId = oneOf(v.templateId, ['cancel-contract', 'cancel-rent'] as const, 'cancel-contract')
  const lang = oneOf(v.lang, LETTER_LANGS, 'it')
  const base = newLetter(lang, templateId, sender)
  const ph = FILL[lang]
  const ends = str(v.ends, 10)
  const values: [string, string][] = [
    [ph.number, str(v.number, 60).trim()],
    [ph.name, str(v.holder, 70).trim() || sender.name.trim()],
    [ph.date, /^\d{4}-\d{2}-\d{2}$/.test(ends) ? ends.split('-').reverse().join('.') : ''],
  ]
  const fill = (text: string) => values.reduce((out, [key, val]) => (val ? out.split(key).join(val) : out), text)
  return { ...base, recipient: parsePerson(v.recipient), subject: fill(base.subject), body: fill(base.body) }
}

/** Reads the hand-off once (the page was opened with ?da=scadenze) and removes it. */
let handoff: { taken: boolean; value: unknown } = { taken: false, value: undefined }
function takeHandoff(): unknown {
  if (handoff.taken) return handoff.value
  handoff = { taken: true, value: undefined }
  if (typeof window === 'undefined' || new URLSearchParams(window.location.search).get('da') !== 'scadenze') return undefined
  handoff.value = readJson(K.handoff)
  try {
    localStorage.removeItem(K.handoff)
  } catch {
    /* storage disabled */
  }
  window.history.replaceState(null, '', window.location.pathname + window.location.hash)
  return handoff.value
}

// ---------------------------------------------------------------- hook

export function useLettereStore() {
  const [lang, setLang] = useUiLang()
  const [sender, setSender] = useState<Person>(() => parsePerson(readJson(K.sender) ?? EMPTY_PERSON))
  const [letter, setLetter] = useState<Letter>(
    () => letterFromHandoff(takeHandoff(), parsePerson(readJson(K.sender) ?? EMPTY_PERSON)) ?? parseLetter(readJson(K.draft)) ?? newLetter(),
  )

  useEffect(() => {
    const id = setTimeout(() => writeJson(K.sender, sender), 300)
    return () => clearTimeout(id)
  }, [sender])
  useEffect(() => {
    const id = setTimeout(() => writeJson(K.draft, letter), 300)
    return () => clearTimeout(id)
  }, [letter])

  const exportBackup = useCallback(
    () => ({ format: BACKUP_FORMAT, version: 1, exportedAt: new Date().toISOString(), sender, letter }),
    [sender, letter],
  )
  const importBackup = useCallback((raw: unknown) => {
    const b = parseBackup(raw)
    if (!b) return false
    setSender(b.sender)
    setLetter(b.letter)
    return true
  }, [])
  const clearAll = useCallback(() => {
    clearApp(APP)
    setSender({ ...EMPTY_PERSON })
    setLetter(newLetter(letter.lang))
  }, [letter.lang])

  return { lang, setLang, sender, setSender, letter, setLetter, exportBackup, importBackup, clearAll }
}
