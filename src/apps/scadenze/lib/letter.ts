import { storageKey } from '@root/storage'
import type { Address, Contract } from '../types'

/**
 * Hand-off to root / lettere-ch: the cancellation letter, pre-filled.
 * scadenze writes it to localStorage and opens ../lettere/?da=scadenze;
 * lettere reads it once, validates it and removes it. Nothing leaves the browser.
 */
export const HANDOFF_KEY = storageKey('lettere', 'handoff')
export const HANDOFF_FORMAT = 'root/lettere handoff'

export interface Handoff {
  format: typeof HANDOFF_FORMAT
  v: 1
  ts: number
  templateId: 'cancel-contract' | 'cancel-rent'
  lang: 'it' | 'de' | 'fr' | 'en'
  recipient: Address
  number: string
  holder: string
  /** yyyy-mm-dd: the day the contract should end. */
  ends: string
}

export function handoffFor(c: Contract, ends: string, uiLang: string, now = Date.now()): Handoff {
  const lang = uiLang === 'de' || uiLang === 'fr' || uiLang === 'en' ? uiLang : 'it'
  return {
    format: HANDOFF_FORMAT,
    v: 1,
    ts: now,
    templateId: c.category === 'rent' ? 'cancel-rent' : 'cancel-contract',
    lang,
    recipient: { ...c.recipient },
    number: c.number,
    holder: c.holder,
    ends,
  }
}
