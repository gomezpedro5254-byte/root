import { EXPENSE_CATEGORIES, kindOf, type Budgets, type ExpenseCategory, type Tx } from '../types'
import { monthOf } from './dates'

export interface MonthSummary {
  income: number
  expenses: number
  saved: number
  /** income − expenses − saved */
  left: number
  byCategory: { category: ExpenseCategory; spent: number; budget: number | null }[]
}

/** Totals of one month (yyyy-mm). Refunds in an expense category reduce that category. */
export function summarizeMonth(txs: Tx[], ym: string, budgets: Budgets): MonthSummary {
  let income = 0
  let saved = 0
  const spent = new Map<ExpenseCategory, number>()
  for (const t of txs) {
    if (monthOf(t.date) !== ym) continue
    const k = kindOf(t.category)
    if (k === 'in') income += t.cents
    else if (k === 'save') saved -= t.cents
    else spent.set(t.category as ExpenseCategory, (spent.get(t.category as ExpenseCategory) ?? 0) - t.cents)
  }
  const byCategory = EXPENSE_CATEGORIES.map((category) => ({ category, spent: spent.get(category) ?? 0, budget: budgets[category] ?? null }))
    .filter((c) => c.spent !== 0 || c.budget !== null)
    .sort((a, b) => b.spent - a.spent)
  const expenses = byCategory.reduce((s, c) => s + c.spent, 0)
  return { income, expenses, saved, left: income - expenses - saved, byCategory }
}

/** The 12 months of a year: income, expenses and what was left. */
export function yearRows(txs: Tx[], year: string): { ym: string; income: number; expenses: number; left: number }[] {
  return Array.from({ length: 12 }, (_, i) => {
    const ym = `${year}-${String(i + 1).padStart(2, '0')}`
    const s = summarizeMonth(txs, ym, {})
    return { ym, income: s.income, expenses: s.expenses, left: s.left }
  })
}

/** CSV for a spreadsheet (semicolon, as Swiss Excel expects). */
export function txCsv(txs: Tx[], labels: { date: string; text: string; amount: string; category: string; note: string }, catName: (c: Tx['category']) => string): string {
  const esc = (s: string) => (/[;"\n\r]/.test(s) || /^[=+\-@\t]/.test(s) ? `"${s.replace(/^([=+\-@\t])/, "'$1").replace(/"/g, '""')}"` : s)
  const lines = [[labels.date, labels.text, labels.amount, labels.category, labels.note].join(';')]
  for (const t of [...txs].sort((a, b) => a.date.localeCompare(b.date)))
    lines.push([t.date, esc(t.text), (t.cents / 100).toFixed(2), esc(catName(t.category)), esc(t.note)].join(';'))
  return '﻿' + lines.join('\r\n') + '\r\n'
}
