import type { PricesState } from "@/store/slices/pricesSlice"
import type { SettingsState } from "@/store/slices/settingsSlice"
import type { Asset, AssetCategory } from "./types"
import { goldPricePerGram, valueAsset } from "./valuation"

export const NISAB_GRAMS = 85
export const ZAKAT_RATE = 0.025

export type ZakatGroup = "cash" | "gold" | "invest"

export const ZAKAT_GROUPS: { id: ZakatGroup; label: string; categories: AssetCategory[] }[] = [
  { id: "cash", label: "Cash & savings", categories: ["bank", "digital", "ecommerce", "cash", "petty"] },
  { id: "gold", label: "Gold", categories: ["gold"] },
  { id: "invest", label: "Stocks, funds & crypto", categories: ["idx", "us", "mutual", "crypto"] },
]

/**
 * Zakat maal: 2.5% of zakatable wealth once it reaches the nisab (85 g gold at the Antam selling price).
 * Debts due now are deducted: credit card usage and one monthly instalment per loan.
 */
export function computeZakat(assets: Asset[], prices: PricesState, settings: SettingsState, include: ZakatGroup[]) {
  const byGroup = Object.fromEntries(ZAKAT_GROUPS.map((g) => [g.id, 0])) as Record<ZakatGroup, number>
  let debts = 0
  for (const a of assets) {
    const v = valueAsset(a, prices, settings)
    const g = ZAKAT_GROUPS.find((x) => x.categories.includes(a.category))
    if (g) byGroup[g.id] += v.value
    if (a.category === "digital") debts += v.liability
    if (a.category === "loan") debts += Math.min(a.monthlyPayment ?? 0, a.outstanding)
  }
  const goldPrice = goldPricePerGram("antam", prices, "sell")
  const nisab = NISAB_GRAMS * goldPrice
  const gross = include.reduce((s, g) => s + byGroup[g], 0)
  const wealth = Math.max(0, gross - debts)
  const liable = nisab > 0 && wealth >= nisab
  return { byGroup, debts, gross, wealth, goldPrice, nisab, liable, due: liable ? wealth * ZAKAT_RATE : 0 }
}
