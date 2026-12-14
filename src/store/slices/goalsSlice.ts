import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Goal } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"

export interface GoalsState {
  items: Goal[]
}

export const initialGoalsState: GoalsState = { items: [] }

const goalsSlice = createSlice({
  name: "goals",
  initialState: initialGoalsState,
  reducers: {
    /** createdAt 0 = new goal; both stamps are set here. */
    upsertGoal(state, action: PayloadAction<Goal>) {
      const now = Date.now()
      const g = { ...action.payload, createdAt: action.payload.createdAt || now, updatedAt: now }
      const i = state.items.findIndex((x) => x.id === g.id)
      if (i === -1) state.items.push(g)
      else state.items[i] = g
    },
    removeGoal(state, action: PayloadAction<string>) {
      state.items = state.items.filter((g) => g.id !== action.payload)
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialGoalsState, ...payload?.goals }))
    b.addCase(resetAll, () => initialGoalsState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.items = payload.goals
    })
  },
})

export const { upsertGoal, removeGoal } = goalsSlice.actions
export default goalsSlice.reducer
