import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { applyMerged, hydrate, resetAll } from "../actions"

export interface SettingsState {
  hideBalances: boolean
  goldValuation: "buyback" | "sell"
  autoAdjustBalance: boolean
  /** Last edit to the synced settings (not hideBalances, which is per device). */
  updatedAt: number
}

export const initialSettingsState: SettingsState = {
  hideBalances: false,
  goldValuation: "buyback",
  autoAdjustBalance: true,
  updatedAt: 0,
}

const settingsSlice = createSlice({
  name: "settings",
  initialState: initialSettingsState,
  reducers: {
    toggleHideBalances(state) {
      state.hideBalances = !state.hideBalances
    },
    setGoldValuation(state, action: PayloadAction<SettingsState["goldValuation"]>) {
      state.goldValuation = action.payload
      state.updatedAt = Date.now()
    },
    setAutoAdjustBalance(state, action: PayloadAction<boolean>) {
      state.autoAdjustBalance = action.payload
      state.updatedAt = Date.now()
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialSettingsState, ...payload?.settings }))
    b.addCase(resetAll, () => initialSettingsState)
    b.addCase(applyMerged, (state, { payload }) => ({ ...state, ...payload.settings }))
  },
})

export const { toggleHideBalances, setGoldValuation, setAutoAdjustBalance } = settingsSlice.actions
export default settingsSlice.reducer
