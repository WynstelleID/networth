import { type Currency, isForeign } from "./currency"
import type { Asset, AssetCategory, GoldBrand } from "./types"
import type { PricesState } from "@/store/slices/pricesSlice"
import type { SettingsState } from "@/store/slices/settingsSlice"

export interface Valuation {
  value: number
  liability: number
  cost?: number
  priceMissing: boolean
}

export function goldPricePerGram(brand: GoldBrand, prices: PricesState, basis: SettingsState["goldValuation"]) {
  const manual = prices.manual.gold[brand]
  if (manual) return manual
  const quote = brand === "other" ? prices.gold.antam : (prices.gold[brand] ?? prices.gold.antam)
  return quote?.[basis] || quote?.sell || 0
}

export function usdIdrRate(prices: PricesState) {
  return prices.manual.usdIdr ?? prices.usdIdr ?? 0
}

/** IDR per unit. USD honours the manual override from Settings. */
export function fxRate(code: Currency | undefined, prices: PricesState) {
  if (!isForeign(code)) return 1
  if (code === "USD") return usdIdrRate(prices) || prices.fx?.USD || 0
  return prices.fx?.[code] ?? 0
}

export function valueAsset(a: Asset, prices: PricesState, settings: SettingsState): Valuation {
  switch (a.category) {
    case "gold": {
      const ppg = a.manualPricePerGram || goldPricePerGram(a.brand, prices, settings.goldValuation)
      return {
        value: a.grams * ppg,
        liability: 0,
        cost: a.buyPricePerGram ? a.buyPricePerGram * a.grams : undefined,
        priceMissing: !ppg,
      }
    }
    case "idx": {
      // Live IDX price when fetched, otherwise the price typed in the form.
      const price = prices.stocks?.[`${a.ticker.toUpperCase()}.JK`] || a.currentPrice
      const shares = a.lots * 100
      return { value: shares * price, liability: 0, cost: shares * a.avgPrice, priceMissing: !price }
    }
    case "us": {
      const rate = usdIdrRate(prices)
      return {
        value: a.shares * (prices.stocks?.[a.ticker.toUpperCase()] || a.currentPriceUsd) * rate,
        liability: 0,
        cost: a.shares * a.avgPriceUsd * rate,
        priceMissing: !rate || !(prices.stocks?.[a.ticker.toUpperCase()] || a.currentPriceUsd),
      }
    }
    case "mutual":
      return { value: a.currentValue, liability: 0, cost: a.investedAmount, priceMissing: false }
    case "digital": {
      const rate = fxRate(a.currency, prices)
      return { value: a.balance * rate, liability: a.creditUsed || 0, priceMissing: !rate }
    }
    case "crypto": {
      const p = a.manualPriceIdr || prices.crypto[a.coinId]?.idr || 0
      return { value: a.amount * p, liability: 0, priceMissing: !p }
    }
    case "cash":
    case "bank": {
      const rate = fxRate(a.currency, prices)
      return { value: a.balance * rate, liability: 0, priceMissing: !rate }
    }
    case "loan":
      return { value: 0, liability: a.outstanding, priceMissing: false }
    default:
      return { value: a.balance, liability: 0, priceMissing: false }
  }
}

/** What a list shows for an asset: its value, or what's still owed on a loan (negative). */
export const shownValue = (a: Asset, v: Valuation) => (a.category === "loan" ? -v.liability : v.value)

export interface Totals {
  assets: number
  liabilities: number
  netWorth: number
  byCategory: Record<AssetCategory, number>
}

export function computeTotals(items: Asset[], prices: PricesState, settings: SettingsState): Totals {
  const byCategory = {} as Record<AssetCategory, number>
  let assets = 0
  let liabilities = 0
  for (const a of items) {
    const v = valueAsset(a, prices, settings)
    byCategory[a.category] = (byCategory[a.category] ?? 0) + shownValue(a, v)
    assets += v.value
    liabilities += v.liability
  }
  return { assets, liabilities, netWorth: assets - liabilities, byCategory }
}
