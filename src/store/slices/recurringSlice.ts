import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { nextMonthly } from "@/lib/format"
import type { Recurring } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"

export interface RecurringState {
  items: Recurring[]
}

export const initialRecurringState: RecurringState = { items: [] }

const recurringSlice = createSlice({
  name: "recurring",
  initialState: initialRecurringState,
  reducers: {
    addRecurring(state, action: PayloadAction<Omit<Recurring, "createdAt" | "updatedAt">>) {
      const now = Date.now()
      state.items.push({ ...action.payload, createdAt: now, updatedAt: now })
    },
    /** Moves to the next month after recording or skipping the current occurrence. */
    advanceRecurring(state, action: PayloadAction<string>) {
      const r = state.items.find((x) => x.id === action.payload)
      if (!r) return
      r.nextDate = nextMonthly(r.nextDate, r.day)
      r.updatedAt = Date.now()
    },
    removeRecurring(state, action: PayloadAction<string>) {
      state.items = state.items.filter((r) => r.id !== action.payload)
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialRecurringState, ...payload?.recurring }))
    b.addCase(resetAll, () => initialRecurringState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.items = payload.recurring
    })
  },
})

export const { addRecurring, advanceRecurring, removeRecurring } = recurringSlice.actions
export default recurringSlice.reducer
