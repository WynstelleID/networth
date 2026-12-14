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
  | "loan"

export type GoldBrand = "antam" | "ubs" | "galeri24" | "other"
export type MutualFundType = "money_market" | "fixed_income" | "equity" | "mixed"
export type LoanKind = "mortgage" | "vehicle" | "paylater" | "personal" | "other"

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

/** Debt counted as a liability. Payments are transfers to `credit`; spending on paylater is an expense from `credit`. */
export interface LoanAsset extends BaseAsset {
  category: "loan"
  kind: LoanKind
  lender: string
  /** Principal still owed, IDR. */
  outstanding: number
  /** Original amount borrowed, for payoff progress. */
  principal?: number
  monthlyPayment?: number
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
  | LoanAsset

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
  /** Transfers only: destination. `credit` on a digital bank or loan means paying it off. */
  toAccountId?: string
  toAccountField?: AccountField
  /** Transfers only: fee taken from the source account; counted as an expense. */
  fee?: number
  /** Transfers with an investment side: units sold or bought (lots, shares, coins, grams). Unused for mutual funds. */
  qty?: number
  /**
   * Sales only: rupiah cost of what was sold, stamped on save from the average price. Realized gain = amount − costBasis.
   * Absent when the cost isn't known (crypto, gold without a buy price, sales recorded before this existed).
   */
  costBasis?: number
  /** Income only: the investment that paid it (dividend). */
  holdingId?: string
  createdAt: number
  updatedAt?: number
}

/** Monthly template. Never posts on its own: due items wait in Upcoming, so two synced devices can't both create one. */
export interface Recurring {
  id: string
  /** Fields copied into each occurrence. */
  tx: Omit<Transaction, "id" | "date" | "createdAt" | "updatedAt">
  /** Day of the month it falls on; short months use their last day. */
  day: number
  nextDate: string
  createdAt: number
  updatedAt: number
}

export interface Goal {
  id: string
  name: string
  /** Fixed target, IDR. Ignored when `months` is set. */
  target?: number
  /** Emergency fund: the target is this many months of average spending. */
  months?: number
  /** Assets whose current value counts toward the goal. */
  assetIds: string[]
  targetDate?: string
  createdAt: number
  updatedAt: number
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
