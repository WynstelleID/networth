import { createSelector } from "@reduxjs/toolkit"
import { useDispatch, useSelector, useStore } from "react-redux"
import { computeTotals } from "@/lib/valuation"
import type { LiquidAsset } from "@/lib/types"
import type { AppDispatch, AppStore, RootState } from "./index"

export const useAppDispatch = useDispatch.withTypes<AppDispatch>()
export const useAppSelector = useSelector.withTypes<RootState>()
export const useAppStore = useStore.withTypes<AppStore>()

export const selectTotals = createSelector(
  [(s: RootState) => s.assets.items, (s: RootState) => s.prices, (s: RootState) => s.settings],
  computeTotals,
)

export const selectLiquidAccounts = createSelector([(s: RootState) => s.assets.items], (items) =>
  items.filter((a): a is LiquidAsset => "balance" in a),
)
