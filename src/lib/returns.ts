import type { Asset, Transaction } from "./types"

/** Rupiah cost of the units a sale takes out, at the holding's current average price. Undefined when unknown. */
export function saleCostBasis(a: Asset, tx: Transaction, usdIdr: number): number | undefined {
  const qty = tx.qty ?? 0
  switch (a.category) {
    case "idx":
      return a.avgPrice ? qty * 100 * a.avgPrice : undefined
    case "us":
      return a.avgPriceUsd && usdIdr ? qty * a.avgPriceUsd * usdIdr : undefined
    case "gold":
      return a.buyPricePerGram ? qty * a.buyPricePerGram : undefined
    case "mutual":
      // Mutual fund sales take amount + fee of value out of the fund.
      return a.investedAmount !== undefined && a.currentValue > 0
        ? a.investedAmount * Math.min(1, (tx.amount + (tx.fee ?? 0)) / a.currentValue)
        : undefined
    default:
      return undefined
  }
}

export const isSale = (t: Transaction) => t.type === "transfer" && t.accountField === "holding"

/** Amount received minus the cost of what was sold. */
export const realizedGain = (t: Transaction) => (isSale(t) && t.costBasis !== undefined ? t.amount - t.costBasis : undefined)

export interface HoldingReturn {
  id: string
  realized: number
  dividends: number
}

/** Realized gains and dividends in a year (`yyyy`), per holding, plus sales whose cost isn't known. */
export function yearlyReturns(items: Transaction[], year: string) {
  const by = new Map<string, HoldingReturn>()
  const row = (id: string) => by.get(id) ?? (by.set(id, { id, realized: 0, dividends: 0 }).get(id) as HoldingReturn)
  let unknownSales = 0
  for (const t of items) {
    if (!t.date.startsWith(year)) continue
    if (isSale(t) && t.accountId) {
      const g = realizedGain(t)
      if (g === undefined) unknownSales++
      else row(t.accountId).realized += g
    } else if (t.type === "income" && t.holdingId) row(t.holdingId).dividends += t.amount
  }
  const rows = [...by.values()].sort((a, b) => b.realized + b.dividends - (a.realized + a.dividends))
  const realized = rows.reduce((s, r) => s + r.realized, 0)
  const dividends = rows.reduce((s, r) => s + r.dividends, 0)
  return { rows, realized, dividends, total: realized + dividends, unknownSales }
}
