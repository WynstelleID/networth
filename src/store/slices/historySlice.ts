import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Snapshot } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"

export interface HistoryState {
  snapshots: Snapshot[]
}

export const initialHistoryState: HistoryState = { snapshots: [] }

const historySlice = createSlice({
  name: "history",
  initialState: initialHistoryState,
  reducers: {
    recordSnapshot(state, action: PayloadAction<Snapshot>) {
      const i = state.snapshots.findIndex((s) => s.date === action.payload.date)
      if (i === -1) {
        state.snapshots.push(action.payload)
        state.snapshots.sort((a, b) => a.date.localeCompare(b.date))
      } else state.snapshots[i] = action.payload
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialHistoryState, ...payload?.history }))
    b.addCase(resetAll, () => initialHistoryState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.snapshots = payload.snapshots
    })
  },
})

export const { recordSnapshot } = historySlice.actions
export default historySlice.reducer
