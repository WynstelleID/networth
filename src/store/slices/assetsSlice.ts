import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { AccountField, Asset } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"

export interface AssetsState {
  items: Asset[]
}

export const initialAssetsState: AssetsState = { items: [] }

const assetsSlice = createSlice({
  name: "assets",
  initialState: initialAssetsState,
  reducers: {
    addAsset(state, action: PayloadAction<Asset>) {
      state.items.push(action.payload)
    },
    updateAsset(state, action: PayloadAction<Asset>) {
      const i = state.items.findIndex((a) => a.id === action.payload.id)
      if (i !== -1) state.items[i] = { ...action.payload, updatedAt: Date.now() }
    },
    removeAsset(state, action: PayloadAction<string>) {
      state.items = state.items.filter((a) => a.id !== action.payload)
    },
    adjustBalance(state, action: PayloadAction<{ id: string; delta: number; field: AccountField }>) {
      const { id, delta, field } = action.payload
      const a = state.items.find((x) => x.id === id)
      if (!a || !("balance" in a)) return
      if (field === "credit" && a.category === "digital") a.creditUsed = Math.max(0, (a.creditUsed || 0) + delta)
      else a.balance = (a.balance || 0) + delta
      a.updatedAt = Date.now()
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialAssetsState, ...payload?.assets }))
    b.addCase(resetAll, () => initialAssetsState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.items = payload.assets
    })
  },
})

export const { addAsset, updateAsset, removeAsset, adjustBalance } = assetsSlice.actions
export default assetsSlice.reducer
