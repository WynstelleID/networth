import { CATEGORY_MAP, FUND_TYPES, GOLD_BRANDS, LOAN_KINDS } from "./categories"
import { type Currency, formatCurrency, isForeign } from "./currency"
import { formatIDRCompact, formatNumber } from "./format"
import type { Asset, AssetCategory, GoldBrand, LoanKind, MutualFundType } from "./types"

export function assetTitle(a: Asset): string {
  switch (a.category) {
    case "idx":
    case "us":
      return a.ticker
    case "bank":
    case "digital":
      return a.name ? `${a.institution} · ${a.name}` : a.institution
    case "ecommerce":
      return a.name ? `${a.platform} · ${a.name}` : a.platform
    case "crypto":
      return a.symbol
    case "loan":
      return a.name ? `${a.lender} · ${a.name}` : a.lender
    case "cash":
      return a.name || (isForeign(a.currency) ? `Cash ${a.currency}` : "Cash")
    case "gold":
      return a.name || `${GOLD_BRANDS.find((b) => b.id === a.brand)?.label ?? "Gold"} ${formatNumber(a.grams)} g`
    default:
      return a.name || CATEGORY_MAP[a.category].label
  }
}

export function assetSubtitle(a: Asset): string {
  switch (a.category) {
    case "gold":
      return `${formatNumber(a.grams)} g · ${GOLD_BRANDS.find((b) => b.id === a.brand)?.label}`
    case "idx":
      return `${formatNumber(a.lots)} lot${a.name ? ` · ${a.name}` : ""}`
    case "us":
      return `${formatNumber(a.shares)} sh${a.name ? ` · ${a.name}` : ""}`
    case "mutual":
      return [FUND_TYPES.find((f) => f.id === a.fundType)?.label, a.manager].filter(Boolean).join(" · ")
    case "crypto":
      return `${formatNumber(a.amount)} · ${a.platform}`
    case "digital":
      return [isForeign(a.currency) ? `${formatCurrency(a.balance, a.currency)} · valas` : "Savings", a.creditUsed ? "credit card" : null]
        .filter(Boolean)
        .join(" + ")
    case "loan":
      return [LOAN_KINDS.find((k) => k.id === a.kind)?.label, a.monthlyPayment ? `${formatIDRCompact(a.monthlyPayment)}/bln` : null]
        .filter(Boolean)
        .join(" · ")
    case "bank":
    case "cash":
      return isForeign(a.currency) ? `${formatCurrency(a.balance, a.currency)} · valas` : (a.notes ?? "")
    default:
      return a.notes ?? ""
  }
}

export const INVESTMENT_CATEGORIES = ["idx", "us", "crypto", "gold", "mutual"] as const

/** Unit an investment is counted in, for sell/buy quantities. Mutual funds are counted in rupiah instead. */
export function holdingUnit(a: Asset) {
  switch (a.category) {
    case "idx":
      return "lot"
    case "us":
      return "sh"
    case "crypto":
      return a.symbol
    case "gold":
      return "g"
    default:
      return null
  }
}

/** Current units held: lots, shares, coins, grams; rupiah value for mutual funds. */
export function holdingUnits(a: Asset) {
  switch (a.category) {
    case "idx":
      return a.lots
    case "us":
      return a.shares
    case "crypto":
      return a.amount
    case "gold":
      return a.grams
    case "mutual":
      return a.currentValue
    default:
      return 0
  }
}

/** Flat string form state shared by every category. Numbers typed with decimals stay strings until save. */
export interface AssetDraft {
  category: AssetCategory
  name: string
  notes: string
  brand: GoldBrand
  grams: string
  buyPricePerGram?: number
  manualPricePerGram?: number
  ticker: string
  lots: string
  avgPrice?: number
  currentPrice?: number
  shares: string
  avgPriceUsd: string
  currentPriceUsd: string
  institution: string
  balance?: number
  creditLimit?: number
  creditUsed?: number
  fundType: MutualFundType
  manager: string
  investedAmount?: number
  currentValue?: number
  platform: string
  coinId: string
  symbol: string
  amount: string
  manualPriceIdr?: number
  currency: Currency
  /** Balance typed in a foreign currency (decimals allowed). */
  fxAmount: string
  kind: LoanKind
  outstanding?: number
  principal?: number
  monthlyPayment?: number
}

export function emptyDraft(category: AssetCategory): AssetDraft {
  return {
    category,
    name: "",
    notes: "",
    brand: "antam",
    grams: "",
    currency: "IDR",
    fxAmount: "",
    ticker: "",
    lots: "",
    shares: "",
    avgPriceUsd: "",
    currentPriceUsd: "",
    institution: "",
    fundType: "money_market",
    manager: "",
    platform: "",
    coinId: "bitcoin",
    symbol: "BTC",
    amount: "",
    kind: "mortgage",
  }
}

const s = (n: number | undefined) => (n ? String(n) : "")

export function draftFromAsset(a: Asset): AssetDraft {
  const d: AssetDraft = { ...emptyDraft(a.category), name: a.name, notes: a.notes ?? "" }
  switch (a.category) {
    case "gold":
      return { ...d, brand: a.brand, grams: s(a.grams), buyPricePerGram: a.buyPricePerGram, manualPricePerGram: a.manualPricePerGram }
    case "idx":
      return { ...d, ticker: a.ticker, lots: s(a.lots), avgPrice: a.avgPrice, currentPrice: a.currentPrice }
    case "us":
      return { ...d, ticker: a.ticker, shares: s(a.shares), avgPriceUsd: s(a.avgPriceUsd), currentPriceUsd: s(a.currentPriceUsd) }
    case "bank":
      return { ...d, institution: a.institution, ...balanceDraft(a) }
    case "mutual":
      return { ...d, fundType: a.fundType, manager: a.manager ?? "", investedAmount: a.investedAmount, currentValue: a.currentValue }
    case "digital":
      return { ...d, institution: a.institution, ...balanceDraft(a), creditLimit: a.creditLimit, creditUsed: a.creditUsed }
    case "ecommerce":
      return { ...d, platform: a.platform, balance: a.balance }
    case "crypto":
      return { ...d, platform: a.platform, coinId: a.coinId, symbol: a.symbol, amount: s(a.amount), manualPriceIdr: a.manualPriceIdr }
    case "cash":
      return { ...d, ...balanceDraft(a) }
    case "loan":
      return { ...d, institution: a.lender, kind: a.kind, outstanding: a.outstanding, principal: a.principal, monthlyPayment: a.monthlyPayment }
    default:
      return { ...d, balance: a.balance }
  }
}

const num = (v: string) => {
  const n = parseFloat(v)
  return Number.isFinite(n) ? n : 0
}

/** Foreign balances live in fxAmount (decimals); rupiah balances in balance (whole numbers). */
function balanceDraft(a: { balance: number; currency?: Currency }): Partial<AssetDraft> {
  return isForeign(a.currency) ? { currency: a.currency, fxAmount: s(a.balance) } : { currency: "IDR", balance: a.balance }
}

const balanceFromDraft = (d: AssetDraft) =>
  isForeign(d.currency) ? { currency: d.currency, balance: num(d.fxAmount) } : { balance: d.balance ?? 0 }

export function assetFromDraft(d: AssetDraft, id: string, createdAt: number): Asset {
  const base = { id, name: d.name.trim(), notes: d.notes.trim() || undefined, createdAt, updatedAt: Date.now() }
  switch (d.category) {
    case "gold":
      return { ...base, category: "gold", brand: d.brand, grams: num(d.grams), buyPricePerGram: d.buyPricePerGram, manualPricePerGram: d.manualPricePerGram }
    case "idx":
      return { ...base, category: "idx", ticker: d.ticker.trim().toUpperCase(), lots: num(d.lots), avgPrice: d.avgPrice ?? 0, currentPrice: d.currentPrice ?? d.avgPrice ?? 0 }
    case "us":
      return {
        ...base,
        category: "us",
        ticker: d.ticker.trim().toUpperCase(),
        shares: num(d.shares),
        avgPriceUsd: num(d.avgPriceUsd),
        currentPriceUsd: num(d.currentPriceUsd) || num(d.avgPriceUsd),
      }
    case "bank":
      return { ...base, category: "bank", institution: d.institution.trim(), ...balanceFromDraft(d) }
    case "mutual":
      return { ...base, category: "mutual", fundType: d.fundType, manager: d.manager.trim() || undefined, investedAmount: d.investedAmount, currentValue: d.currentValue ?? d.investedAmount ?? 0 }
    case "digital":
      return {
        ...base,
        category: "digital",
        institution: d.institution.trim(),
        ...balanceFromDraft(d),
        creditLimit: d.creditLimit,
        creditUsed: d.creditUsed ?? 0,
      }
    case "ecommerce":
      return { ...base, category: "ecommerce", platform: d.platform.trim(), balance: d.balance ?? 0 }
    case "crypto":
      return {
        ...base,
        category: "crypto",
        platform: d.platform.trim(),
        coinId: d.coinId.trim().toLowerCase(),
        symbol: d.symbol.trim().toUpperCase() || d.coinId.toUpperCase(),
        amount: num(d.amount),
        manualPriceIdr: d.manualPriceIdr,
      }
    case "cash":
      return { ...base, category: "cash", ...balanceFromDraft(d) }
    case "petty":
      return { ...base, category: "petty", balance: d.balance ?? 0 }
    case "loan":
      return {
        ...base,
        category: "loan",
        kind: d.kind,
        lender: d.institution.trim(),
        outstanding: d.outstanding ?? 0,
        principal: d.principal,
        monthlyPayment: d.monthlyPayment,
      }
  }
}

/** Returns a readable message for the first missing required field, or null. */
export function validateDraft(d: AssetDraft): string | null {
  switch (d.category) {
    case "gold":
      return num(d.grams) > 0 ? null : "Enter the weight in grams."
    case "idx":
      return !d.ticker.trim() ? "Enter the ticker, e.g. BBCA." : num(d.lots) > 0 ? null : "Enter the number of lots."
    case "us":
      return !d.ticker.trim() ? "Enter the ticker, e.g. VOO." : num(d.shares) > 0 ? null : "Enter the number of shares."
    case "bank":
    case "digital":
      return d.institution.trim() ? null : "Enter the bank name."
    case "ecommerce":
      return d.platform.trim() ? null : "Enter the platform name."
    case "loan":
      return d.institution.trim() ? null : "Enter the lender, e.g. BCA or Kredivo."
    case "mutual":
      return d.name.trim() ? null : "Enter the fund name."
    case "crypto":
      return !d.coinId.trim() ? "Choose a coin." : num(d.amount) > 0 ? null : "Enter the amount held."
    default:
      return null
  }
}
