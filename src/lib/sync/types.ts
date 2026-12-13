import type { Asset, Recurring, Snapshot, Transaction } from "@/lib/types"
import type { PricesState } from "@/store/slices/pricesSlice"
import type { SettingsState } from "@/store/slices/settingsSlice"

/** `recurring` is absent in payloads written before recurring transactions existed. */
export type Tombstones = { assets: Record<string, number>; transactions: Record<string, number>; recurring?: Record<string, number> }

export type SyncedPrices = Omit<PricesState, "status" | "error">
export type SyncedSettings = Pick<SettingsState, "goldValuation" | "autoAdjustBalance" | "budgets" | "updatedAt">

/** Everything that travels between devices. Device-only state (hide balances, sync key) stays local. */
export interface SyncData {
  v: 1
  assets: Asset[]
  transactions: Transaction[]
  /** Absent in payloads written before recurring transactions existed. */
  recurring: Recurring[]
  tombstones: Tombstones
  snapshots: Snapshot[]
  prices: SyncedPrices
  settings: SyncedSettings
}

export interface EncryptedPayload {
  v: 1
  iv: string
  ct: string
  z: boolean
}
