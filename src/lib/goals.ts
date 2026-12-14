import type { PricesState } from "@/store/slices/pricesSlice"
import type { SettingsState } from "@/store/slices/settingsSlice"
import { parseDateKey } from "./format"
import type { Asset, Goal } from "./types"
import { valueAsset } from "./valuation"

export const goalTarget = (g: Goal, avgExpense: number) => (g.months ? g.months * avgExpense : (g.target ?? 0))

function monthsUntil(from: string, to: string) {
  const a = parseDateKey(from)
  const b = parseDateKey(to)
  return (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth() + (b.getDate() >= a.getDate() ? 0 : -1)
}

/**
 * Saved = current value of the linked assets. ETA assumes the average monthly net cash flow keeps going into the goal.
 * `perMonth` is what's needed each month to hit the target date.
 */
export function goalProgress(g: Goal, assets: Asset[], prices: PricesState, settings: SettingsState, avg: { expense: number; net: number }, today: string) {
  const target = goalTarget(g, avg.expense)
  const saved = assets.filter((a) => g.assetIds.includes(a.id)).reduce((s, a) => s + valueAsset(a, prices, settings).value, 0)
  const remaining = Math.max(0, target - saved)
  const etaMonths = remaining === 0 ? 0 : avg.net > 0 ? Math.ceil(remaining / avg.net) : null
  const left = g.targetDate ? Math.max(1, monthsUntil(today, g.targetDate)) : null
  return { target, saved, remaining, ratio: target ? Math.min(saved / target, 1) : 0, etaMonths, perMonth: left && remaining ? remaining / left : null }
}
