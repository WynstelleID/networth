import type { Transaction } from "./types"

export function monthlySummary(items: Transaction[], month: string) {
  let income = 0
  let expense = 0
  for (const t of items) {
    if (!t.date.startsWith(month)) continue
    // Moving money between your own accounts isn't income or spending; only a transfer fee is.
    if (t.type === "income") income += t.amount
    else if (t.type === "transfer") expense += t.fee ?? 0
    else expense += t.amount
  }
  return { income, expense, net: income - expense }
}

/** Expenses per category in a month. Transfer fees aren't tied to a category, so they're left out. */
export function spendingByCategory(items: Transaction[], month: string) {
  const out: Record<string, number> = {}
  for (const t of items) if (t.type === "expense" && t.date.startsWith(month)) out[t.category] = (out[t.category] ?? 0) + t.amount
  return out
}

/**
 * Average monthly income, spending and net over the last `n` complete months that have any records.
 * Falls back to the current month when there's no earlier history.
 */
export function averageMonthly(items: Transaction[], current: string, n = 3) {
  const months = Array.from({ length: n }, (_, i) => shiftMonth(current, -(i + 1))).filter((m) => items.some((t) => t.date.startsWith(m)))
  const use = months.length ? months : [current]
  const sums = use.map((m) => monthlySummary(items, m))
  const avg = (k: "income" | "expense" | "net") => sums.reduce((s, x) => s + x[k], 0) / use.length
  return { income: avg("income"), expense: avg("expense"), net: avg("net"), months: months.length }
}

export function shiftMonth(month: string, delta: number) {
  const [y, m] = month.split("-").map(Number)
  const d = new Date(y, m - 1 + delta, 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`
}
