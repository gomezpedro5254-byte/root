import type { Category, Rule, Tx } from '../types'
import type { RawEntry } from './importers'

/**
 * Built-in hints for Swiss shops, transport, insurers and telecoms. Rules the person
 * makes ("always put X in Y") come first. Matching is on whole words, case-insensitive.
 */
const HINTS: [Category, RegExp][] = [
  ['salute', /\b(css|helsana|swica|sanitas|visana|assura|groupe mutuel|concordia|kpt|atupri|ökk|oekk|sympany|egk|agrisano|cassa malati|krankenkasse|caisse[- ]maladie|farmacia|apotheke|pharmacie|amavita|sun ?store|coop vitality|dr\.? med)\b/i],
  ['assicurazioni', /\b(axa|mobiliar|mobiliare|zurich versicherung|zurich assicurazioni|generali|allianz|baloise|helvetia|vaudoise|smile\.direct|tcs)\b/i],
  ['spesa', /\b(migros|coop|denner|lidl|aldi|volg|spar|manor food|aligro|globus delicatessa|otto'?s|landi)\b/i],
  ['trasporti', /\b(sbb|cff|ffs|tpl|fart|autopostale|postauto|arcobaleno|ztv|zvv|tpg|bls|shell|avia|bp|eni|agrola|tamoil|socar|migrol|parking|parcheggio|parkhaus|mobility|uber)\b/i],
  ['comunicazioni', /\b(swisscom|sunrise|salt|wingo|yallo|quickline|upc|serafe|m-budget mobile|coop mobile|init7)\b/i],
  ['casa', /\b(affitto|miete|loyer|pigione|ses|aet|aim|ewz|ckw|bkw|romande energie|elettricità|strom|energie|nebenkosten|spese accessorie|charges)\b/i],
  ['tasse', /\b(imposte|steuern|steueramt|impôts|ufficio circondariale di tassazione|amministrazione federale delle contribuzioni|estv|tassa|gebühr)\b/i],
  ['svago', /\b(netflix|spotify|disney|cinema|kino|ristorante|restaurant|pizzeria|bar|starbucks|mcdonald|burger king|ticketcorner|steam|playstation)\b/i],
  ['acquisti', /\b(zalando|galaxus|digitec|ikea|interdiscount|media ?markt|fust|h&m|zara|manor|decathlon|ochsner|amazon|aliexpress|brack)\b/i],
  ['bambini', /\b(asilo|nido|kita|scuola|schule|école|doposcuola|smallable|babywalz|kinderzimmer)\b/i],
  ['risparmio', /\b(3a|pilastro 3a|säule 3a|pilier 3a|viac|frankly|finpension|risparmio|sparkonto|épargne)\b/i],
  ['stipendio', /\b(stipendio|salario|lohn|gehalt|salaire|paga)\b/i],
]

export function categorize(text: string, cents: number, rules: Rule[]): Category {
  const low = text.toLowerCase()
  for (const r of rules) if (r.match && low.includes(r.match.toLowerCase())) return r.category
  for (const [cat, re] of HINTS) {
    if (!re.test(text)) continue
    // A salary is money in; refunds from an insurer are still "salute".
    if (cat === 'stipendio' && cents < 0) continue
    return cat
  }
  return cents > 0 ? 'entrate' : 'altro'
}

/** The words that best describe who was paid: used to suggest a rule. */
export function ruleWord(text: string): string {
  const first = text.split(' · ')[0] ?? text
  return first
    .replace(/\b\d[\d.,:/'-]*\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .split(' ')
    .slice(0, 3)
    .join(' ')
    .slice(0, 40)
}

const norm = (s: string) => s.toLowerCase().replace(/\s+/g, ' ').trim().slice(0, 80)

/**
 * Turns statement lines into transactions, skipping those already imported.
 * Two identical lines on the same day (two coffees) are both kept: the n-th
 * occurrence of a line gets its own fingerprint.
 */
export function mergeImport(existing: Tx[], entries: RawEntry[], rules: Rule[], newId: () => string): { added: Tx[]; duplicates: number } {
  const known = new Set(existing.map((t) => t.hash).filter(Boolean))
  const seen = new Map<string, number>()
  const added: Tx[] = []
  let duplicates = 0
  for (const e of entries) {
    const base = `${e.date}|${e.cents}|${norm(e.text)}`
    const n = (seen.get(base) ?? 0) + 1
    seen.set(base, n)
    const hash = `${base}#${n}`
    if (known.has(hash)) {
      duplicates++
      continue
    }
    added.push({ id: newId(), date: e.date, cents: e.cents, text: e.text, category: categorize(e.text, e.cents, rules), note: '', hash })
  }
  return { added, duplicates }
}
