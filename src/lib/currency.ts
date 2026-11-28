/** Foreign currencies a balance can be held in. Rates come from CoinGecko via USDT (IDR per unit). */
export const FX_CURRENCIES = [
  { code: "USD", label: "US Dollar" },
  { code: "SGD", label: "Singapore Dollar" },
  { code: "EUR", label: "Euro" },
  { code: "JPY", label: "Japanese Yen" },
  { code: "MYR", label: "Malaysian Ringgit" },
  { code: "AUD", label: "Australian Dollar" },
  { code: "GBP", label: "British Pound" },
  { code: "CNY", label: "Chinese Yuan" },
  { code: "SAR", label: "Saudi Riyal" },
  { code: "HKD", label: "Hong Kong Dollar" },
] as const

export type FxCode = (typeof FX_CURRENCIES)[number]["code"]
export type Currency = "IDR" | FxCode

export const isForeign = (c?: Currency): c is FxCode => !!c && c !== "IDR"

const fmtCache = new Map<string, Intl.NumberFormat>()
export function formatCurrency(value: number, code: FxCode) {
  let f = fmtCache.get(code)
  if (!f) fmtCache.set(code, (f = new Intl.NumberFormat("en-US", { style: "currency", currency: code })))
  return f.format(value || 0)
}
