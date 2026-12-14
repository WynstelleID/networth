import {
  Banknote,
  Bitcoin,
  Building2,
  CandlestickChart,
  Coins,
  Gem,
  Landmark,
  type LucideIcon,
  PiggyBank,
  ShoppingBag,
  Smartphone,
  Wallet,
} from "lucide-react"
import type { AssetCategory, GoldBrand, LoanKind, MutualFundType } from "./types"

export interface CategoryMeta {
  id: AssetCategory
  label: string
  description: string
  icon: LucideIcon
  color: string
  liquid: boolean
}

export const CATEGORIES: CategoryMeta[] = [
  { id: "gold", label: "Emas Fisik", description: "Physical gold", icon: Gem, color: "oklch(0.78 0.14 85)", liquid: false },
  { id: "idx", label: "Saham IDX", description: "Indonesian stocks", icon: CandlestickChart, color: "oklch(0.62 0.17 25)", liquid: false },
  { id: "us", label: "Saham AS / ETF", description: "US stocks & ETFs", icon: Building2, color: "oklch(0.55 0.15 260)", liquid: false },
  { id: "bank", label: "ATM Bank", description: "Bank accounts", icon: Banknote, color: "oklch(0.6 0.12 200)", liquid: true },
  { id: "mutual", label: "Reksadana", description: "Mutual funds", icon: PiggyBank, color: "oklch(0.65 0.15 145)", liquid: false },
  { id: "digital", label: "Bank Digital", description: "Digital banks", icon: Smartphone, color: "oklch(0.6 0.18 300)", liquid: true },
  { id: "ecommerce", label: "Saldo E-Commerce", description: "Held e-commerce balances", icon: ShoppingBag, color: "oklch(0.68 0.17 355)", liquid: true },
  { id: "crypto", label: "Crypto", description: "Cryptocurrency", icon: Bitcoin, color: "oklch(0.72 0.17 65)", liquid: false },
  { id: "cash", label: "Cash", description: "Cash kept at home, or foreign notes", icon: Coins, color: "oklch(0.55 0.08 160)", liquid: true },
  { id: "petty", label: "Petty Cash", description: "Cash in your wallet", icon: Wallet, color: "oklch(0.6 0.03 250)", liquid: true },
  { id: "loan", label: "Pinjaman", description: "Loans, KPR & paylater", icon: Landmark, color: "oklch(0.6 0.19 20)", liquid: false },
]

export const CATEGORY_MAP = Object.fromEntries(CATEGORIES.map((c) => [c.id, c])) as Record<
  AssetCategory,
  CategoryMeta
>

export const GOLD_BRANDS: { id: GoldBrand; label: string }[] = [
  { id: "antam", label: "Antam" },
  { id: "ubs", label: "UBS" },
  { id: "galeri24", label: "Galeri 24" },
  { id: "other", label: "Other" },
]

export const FUND_TYPES: { id: MutualFundType; label: string }[] = [
  { id: "money_market", label: "Pasar Uang" },
  { id: "fixed_income", label: "Pendapatan Tetap" },
  { id: "equity", label: "Saham" },
  { id: "mixed", label: "Campuran" },
]

export const LOAN_KINDS: { id: LoanKind; label: string }[] = [
  { id: "mortgage", label: "KPR" },
  { id: "vehicle", label: "Kredit kendaraan" },
  { id: "paylater", label: "Paylater" },
  { id: "personal", label: "Pinjaman pribadi" },
  { id: "other", label: "Lainnya" },
]

export const DIVIDEND_CATEGORY = "Dividen"
export const INCOME_CATEGORIES = ["Gaji", "Bonus", "Bisnis", "Investasi", DIVIDEND_CATEGORY, "Hadiah", "Refund", "Lainnya"]

export const EXPENSE_CATEGORIES = [
  "Makan & Minum",
  "Transportasi",
  "Belanja",
  "Tagihan",
  "Hiburan",
  "Kesehatan",
  "Pendidikan",
  "Rumah Tangga",
  "Donasi",
  "Lainnya",
]

export const POPULAR_COINS: { id: string; symbol: string; name: string }[] = [
  { id: "bitcoin", symbol: "BTC", name: "Bitcoin" },
  { id: "ethereum", symbol: "ETH", name: "Ethereum" },
  { id: "solana", symbol: "SOL", name: "Solana" },
  { id: "binancecoin", symbol: "BNB", name: "BNB" },
  { id: "ripple", symbol: "XRP", name: "XRP" },
  { id: "tether", symbol: "USDT", name: "Tether" },
  { id: "usd-coin", symbol: "USDC", name: "USD Coin" },
  { id: "dogecoin", symbol: "DOGE", name: "Dogecoin" },
  { id: "cardano", symbol: "ADA", name: "Cardano" },
]

export const DEFAULT_COINS = ["bitcoin", "ethereum", "solana", "binancecoin", "ripple", "tether"]
