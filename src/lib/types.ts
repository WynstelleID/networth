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
  balance: number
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
  balance: number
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
  balance: number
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

export type TransactionType = "income" | "expense"
export type AccountField = "balance" | "credit"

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
  updatedAt?: number
}
