import type { Asset, Snapshot, Transaction } from "@/lib/types"
import type { PricesState } from "@/store/slices/pricesSlice"
import type { SettingsState } from "@/store/slices/settingsSlice"

export type Tombstones = { assets: Record<string, number>; transactions: Record<string, number> }

export type SyncedPrices = Omit<PricesState, "status" | "error">
export type SyncedSettings = Pick<SettingsState, "goldValuation" | "autoAdjustBalance" | "updatedAt">

/** Everything that travels between devices. Device-only state (hide balances, sync key) stays local. */
export interface SyncData {
  v: 1
  assets: Asset[]
  transactions: Transaction[]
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
