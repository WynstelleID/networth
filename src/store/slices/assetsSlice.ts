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
    /**
     * Changes an investment's holding. `units`: lots, shares, coins or grams (rupiah value for mutual funds).
     * `cost`: rupiah added to the cost basis (buys; negative undoes a buy). Sells pass 0 so the average price stays.
     * `costUsd`: the same cost in USD, for US stocks.
     */
    adjustHolding(state, action: PayloadAction<{ id: string; units: number; cost: number; costUsd?: number }>) {
      const { id, units, cost, costUsd = 0 } = action.payload
      const a = state.items.find((x) => x.id === id)
      if (!a) return
      const avg = (prev: number, oldUnits: number, newUnits: number, c: number) =>
        c !== 0 && newUnits > 0 ? Math.max(0, (prev * oldUnits + c) / newUnits) : prev
      switch (a.category) {
        case "idx": {
          const old = a.lots * 100
          a.lots = Math.max(0, a.lots + units)
          a.avgPrice = avg(a.avgPrice, old, a.lots * 100, cost)
          break
        }
        case "us": {
          const old = a.shares
          a.shares = Math.max(0, a.shares + units)
          a.avgPriceUsd = avg(a.avgPriceUsd, old, a.shares, costUsd)
          break
        }
        case "crypto":
          a.amount = Math.max(0, a.amount + units)
          break
        case "gold": {
          const old = a.grams
          a.grams = Math.max(0, a.grams + units)
          // Only track a buy price when it was known before (or this is the first purchase).
          if (cost && (a.buyPricePerGram || old === 0)) a.buyPricePerGram = avg(a.buyPricePerGram ?? 0, old, a.grams, cost) || undefined
          break
        }
        case "mutual": {
          const old = a.currentValue
          a.currentValue = Math.max(0, old + units)
          if (cost) a.investedAmount = Math.max(0, (a.investedAmount ?? 0) + cost)
          else if (old > 0 && a.investedAmount !== undefined) a.investedAmount = (a.investedAmount * a.currentValue) / old
          break
        }
        default:
          return
      }
      a.updatedAt = Date.now()
    },
    removeAsset(state, action: PayloadAction<string>) {
      state.items = state.items.filter((a) => a.id !== action.payload)
    },
    adjustBalance(state, action: PayloadAction<{ id: string; delta: number; field: AccountField }>) {
      const { id, delta, field } = action.payload
      const a = state.items.find((x) => x.id === id)
      if (!a) return
      if (field === "credit" && a.category === "digital") a.creditUsed = Math.max(0, (a.creditUsed || 0) + delta)
      else if (field === "credit" && a.category === "loan") a.outstanding = Math.max(0, (a.outstanding || 0) + delta)
      else if ("balance" in a) a.balance = (a.balance || 0) + delta
      else return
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

export const { addAsset, updateAsset, removeAsset, adjustBalance, adjustHolding } = assetsSlice.actions
export default assetsSlice.reducer
