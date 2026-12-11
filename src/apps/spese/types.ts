/**
 * Categories are fixed (translated in uiText) so that rules, budgets and
 * summaries stay comparable from month to month.
 */
export const EXPENSE_CATEGORIES = ['casa', 'spesa', 'salute', 'assicurazioni', 'trasporti', 'comunicazioni', 'bambini', 'svago', 'acquisti', 'tasse', 'altro'] as const
export const INCOME_CATEGORIES = ['stipendio', 'entrate'] as const
/** Money moved to savings or a 3rd pillar: neither spent nor earned. */
export const SAVING_CATEGORY = 'risparmio' as const

export type ExpenseCategory = (typeof EXPENSE_CATEGORIES)[number]
export type IncomeCategory = (typeof INCOME_CATEGORIES)[number]
export type Category = ExpenseCategory | IncomeCategory | typeof SAVING_CATEGORY
export const CATEGORIES: readonly Category[] = [...EXPENSE_CATEGORIES, ...INCOME_CATEGORIES, SAVING_CATEGORY]

export const kindOf = (c: Category): 'out' | 'in' | 'save' =>
  c === SAVING_CATEGORY ? 'save' : (INCOME_CATEGORIES as readonly string[]).includes(c) ? 'in' : 'out'

export interface Tx {
  id: string
  /** yyyy-mm-dd */
  date: string
  /** Centimes; negative = money out. */
  cents: number
  text: string
  category: Category
  note: string
  /** Import fingerprint (date, amount, text, occurrence): skips duplicates. Empty for manual entries. */
  hash: string
}

/** "Everything whose text contains `match` goes to `category`." Checked before the built-in hints. */
export interface Rule {
  id: string
  match: string
  category: Category
}

/** Monthly limit per expense category, in centimes. */
export type Budgets = Partial<Record<ExpenseCategory, number>>
