import type { AssetsState } from "./slices/assetsSlice"
import type { GoalsState } from "./slices/goalsSlice"
import type { HistoryState } from "./slices/historySlice"
import type { PricesState } from "./slices/pricesSlice"
import type { RecurringState } from "./slices/recurringSlice"
import type { SettingsState } from "./slices/settingsSlice"
import type { SyncState } from "./slices/syncSlice"
import type { TransactionsState } from "./slices/transactionsSlice"

export const STORAGE_KEY = "networth:v1"
export const SCHEMA_VERSION = 1

export interface PersistedState {
  version: number
  assets: AssetsState
  transactions: TransactionsState
  /** Absent in saves made before recurring transactions existed. */
  recurring?: RecurringState
  /** Absent in saves made before goals existed. */
  goals?: GoalsState
  prices: Omit<PricesState, "status" | "error">
  settings: SettingsState
  history: HistoryState
  /** Device-local only: saved to localStorage, never written to an exported backup. */
  sync?: Omit<SyncState, "status" | "error">
}

type Persistable = Omit<PersistedState, "version" | "prices" | "sync"> & { prices: PricesState; sync: SyncState }

export function toPersisted(state: Persistable): PersistedState {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { status, error, ...prices } = state.prices
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { status: _s, error: _e, ...sync } = state.sync
  return {
    version: SCHEMA_VERSION,
    assets: state.assets,
    transactions: state.transactions,
    recurring: state.recurring,
    goals: state.goals,
    prices,
    settings: state.settings,
    history: state.history,
    sync,
  }
}

/** Export shape: everything except the sync code, so a shared backup file can't unlock synced data. */
export function toBackup(state: Persistable): PersistedState {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { sync, ...rest } = toPersisted(state)
  return rest
}

export function loadState(): Partial<PersistedState> | null {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? parseBackup(raw, { includeSync: true }) : null
  } catch {
    return null
  }
}

export function saveState(state: PersistedState) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(state))
  } catch {
    // Quota exceeded or storage disabled: keep running in memory.
  }
}

const isObj = (v: unknown): v is Record<string, unknown> => typeof v === "object" && v !== null && !Array.isArray(v)

/** Validates the outer shape of a backup. Throws with a readable message when the file is not a backup. */
export function parseBackup(raw: string, { includeSync = false } = {}): Partial<PersistedState> {
  const data: unknown = JSON.parse(raw)
  if (!isObj(data)) throw new Error("Backup file must contain a JSON object.")
  const out: Partial<PersistedState> = {}
  if (isObj(data.assets) && Array.isArray(data.assets.items)) out.assets = data.assets as unknown as AssetsState
  if (isObj(data.transactions) && Array.isArray(data.transactions.items))
    out.transactions = data.transactions as unknown as TransactionsState
  if (isObj(data.recurring) && Array.isArray(data.recurring.items)) out.recurring = data.recurring as unknown as RecurringState
  if (isObj(data.goals) && Array.isArray(data.goals.items)) out.goals = data.goals as unknown as GoalsState
  if (isObj(data.prices)) out.prices = data.prices as unknown as PersistedState["prices"]
  if (isObj(data.settings)) out.settings = data.settings as unknown as SettingsState
  if (isObj(data.history) && Array.isArray(data.history.snapshots)) out.history = data.history as unknown as HistoryState
  if (includeSync && isObj(data.sync)) out.sync = data.sync as unknown as PersistedState["sync"]
  if (!out.assets && !out.transactions && !out.sync) throw new Error("No assets or transactions found in this file.")
  return out
}
