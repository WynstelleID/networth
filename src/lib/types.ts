import type { Currency } from "./currency"

export type AssetCategory =
  | "gold"
  | "idx"
  | "us"
  | "bank"
  | "mutual"
  | "digital"
  | "ecommerce"
  | "crypto"
  | "cash"
  | "petty"

export type GoldBrand = "antam" | "ubs" | "galeri24" | "other"
export type MutualFundType = "money_market" | "fixed_income" | "equity" | "mixed"

interface BaseAsset {
  id: string
  name: string
  notes?: string
  createdAt: number
  updatedAt: number
}

export interface GoldAsset extends BaseAsset {
  category: "gold"
  brand: GoldBrand
  grams: number
  buyPricePerGram?: number
  manualPricePerGram?: number
}

export interface IdxStockAsset extends BaseAsset {
  category: "idx"
  ticker: string
  lots: number
  avgPrice: number
  currentPrice: number
}

export interface UsStockAsset extends BaseAsset {
  category: "us"
  ticker: string
  shares: number
  avgPriceUsd: number
  currentPriceUsd: number
}

export interface BankAsset extends BaseAsset {
  category: "bank"
  institution: string
  /** In `currency` (IDR when absent). */
  balance: number
  currency?: Currency
}

export interface MutualFundAsset extends BaseAsset {
  category: "mutual"
  fundType: MutualFundType
  manager?: string
  investedAmount?: number
  currentValue: number
}

export interface DigitalBankAsset extends BaseAsset {
  category: "digital"
  institution: string
  /** Savings balance in `currency` (IDR when absent). Credit card usage is always IDR. */
  balance: number
  currency?: Currency
  creditLimit?: number
  creditUsed: number
}

export interface EcommerceAsset extends BaseAsset {
  category: "ecommerce"
  platform: string
  balance: number
}

export interface CryptoAsset extends BaseAsset {
  category: "crypto"
  platform: string
  coinId: string
  symbol: string
  amount: number
  manualPriceIdr?: number
}

export interface CashAsset extends BaseAsset {
  category: "cash"
  /** In `currency` (IDR when absent). Foreign cash (valas) is valued at the live rate. */
  balance: number
  currency?: Currency
}

export interface PettyCashAsset extends BaseAsset {
  category: "petty"
  balance: number
}

export type Asset =
  | GoldAsset
  | IdxStockAsset
  | UsStockAsset
  | BankAsset
  | MutualFundAsset
  | DigitalBankAsset
  | EcommerceAsset
  | CryptoAsset
  | CashAsset
  | PettyCashAsset

export type LiquidAsset = BankAsset | DigitalBankAsset | EcommerceAsset | CashAsset | PettyCashAsset

export type TransactionType = "income" | "expense" | "transfer"
/** Which part of an asset a transaction touches. `holding` = units of an investment (sell/buy via transfer). */
export type AccountField = "balance" | "credit" | "holding"

export interface Transaction {
  id: string
  type: TransactionType
  amount: number
  category: string
  date: string
  notes?: string
  accountId?: string
  accountField: AccountField
  affectsBalance: boolean
  /** Transfers only: destination. `credit` on a digital bank means paying off its credit card. */
  toAccountId?: string
  toAccountField?: AccountField
  /** Transfers only: fee taken from the source account; counted as an expense. */
  fee?: number
  /** Transfers with an investment side: units sold or bought (lots, shares, coins, grams). Unused for mutual funds. */
  qty?: number
  createdAt: number
  updatedAt?: number
}

export interface GoldQuote {
  sell: number
  buyback: number
}

export interface CoinQuote {
  idr: number
  usd: number
}

export interface Snapshot {
  date: string
  assets: number
  liabilities: number
  netWorth: number
  /** Value of each asset (IDR) that day, keyed by asset id. Recorded from Nov 2026 on. */
  byAsset?: Record<string, number>
  updatedAt?: number
}
