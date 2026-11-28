import type { Transaction } from "./types"

export function monthlySummary(items: Transaction[], month: string) {
  let income = 0
  let expense = 0
  for (const t of items) {
    if (!t.date.startsWith(month)) continue
    if (t.type === "income") income += t.amount
    else expense += t.amount
  }
  return { income, expense, net: income - expense }
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}
