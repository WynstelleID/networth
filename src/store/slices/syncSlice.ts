import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Tombstones } from "@/lib/sync/types"
import { applyMerged, hydrate, resetAll } from "../actions"
import { removeAsset } from "./assetsSlice"
import { removeGoal } from "./goalsSlice"
import { removeRecurring } from "./recurringSlice"
import { deleteTransaction } from "./transactionsSlice"

export interface SyncState {
  /** Secret sync code. Present means sync is on for this device. */
  key: string | null
  lastSyncedAt: number | null
  status: "idle" | "syncing" | "error" | "offline"
  error: string | null
  /** Deletion markers so a delete on one device removes the item on the others. */
  tombstones: Tombstones
}

export const initialSyncState: SyncState = {
  key: null,
  lastSyncedAt: null,
  status: "idle",
  error: null,
  tombstones: { assets: {}, transactions: {}, recurring: {}, goals: {} },
}

const syncSlice = createSlice({
  name: "sync",
  initialState: initialSyncState,
  reducers: {
    enableSync(state, action: PayloadAction<string>) {
      state.key = action.payload
      state.lastSyncedAt = null
      state.status = "idle"
      state.error = null
    },
    disableSync(state) {
      state.key = null
      state.lastSyncedAt = null
      state.status = "idle"
      state.error = null
    },
    syncStarted(state) {
      state.status = "syncing"
      state.error = null
    },
    syncSucceeded(state, action: PayloadAction<number>) {
      state.status = "idle"
      state.lastSyncedAt = action.payload
    },
    syncFailed(state, action: PayloadAction<{ offline: boolean; message: string }>) {
      state.status = action.payload.offline ? "offline" : "error"
      state.error = action.payload.message
    },
  },
  extraReducers: (b) => {
    // A backup file carries no sync section, so importing one keeps this device's sync setup.
    b.addCase(hydrate, (state, { payload }) =>
      payload?.sync
        ? {
            ...initialSyncState,
            ...payload.sync,
            tombstones: {
              assets: payload.sync.tombstones?.assets ?? {},
              transactions: payload.sync.tombstones?.transactions ?? {},
              recurring: payload.sync.tombstones?.recurring ?? {},
              goals: payload.sync.tombstones?.goals ?? {},
            },
            status: "idle",
            error: null,
          }
        : { ...state, status: "idle", error: null },
    )
    b.addCase(resetAll, () => initialSyncState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.tombstones = payload.tombstones
    })
    b.addCase(removeAsset, (state, { payload }) => {
      state.tombstones.assets[payload] = Date.now()
    })
    b.addCase(deleteTransaction, (state, { payload }) => {
      state.tombstones.transactions[payload] = Date.now()
    })
    b.addCase(removeRecurring, (state, { payload }) => {
      ;(state.tombstones.recurring ??= {})[payload] = Date.now()
    })
    b.addCase(removeGoal, (state, { payload }) => {
      ;(state.tombstones.goals ??= {})[payload] = Date.now()
    })
  },
})

export const { enableSync, disableSync, syncStarted, syncSucceeded, syncFailed } = syncSlice.actions
export default syncSlice.reducer
