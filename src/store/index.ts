import {
  type Action,
  combineReducers,
  configureStore,
  createListenerMiddleware,
  type ThunkAction,
} from "@reduxjs/toolkit"
import { todayKey } from "@/lib/format"
import { computeTotals, shownValue, valueAsset } from "@/lib/valuation"
import appReducer from "./slices/appSlice"
import assetsReducer from "./slices/assetsSlice"
import goalsReducer from "./slices/goalsSlice"
import historyReducer, { recordSnapshot } from "./slices/historySlice"
import pricesReducer from "./slices/pricesSlice"
import recurringReducer from "./slices/recurringSlice"
import settingsReducer from "./slices/settingsSlice"
import syncReducer from "./slices/syncSlice"
import transactionsReducer from "./slices/transactionsSlice"
import { applyMerged } from "./actions"
import { runSync } from "./sync"
import { saveState, toPersisted } from "./persist"

const rootReducer = combineReducers({
  app: appReducer,
  assets: assetsReducer,
  transactions: transactionsReducer,
  recurring: recurringReducer,
  goals: goalsReducer,
  prices: pricesReducer,
  settings: settingsReducer,
  history: historyReducer,
  sync: syncReducer,
})

export type RootState = ReturnType<typeof rootReducer>

type Listener = ReturnType<typeof createListenerMiddleware<RootState>>

/** Registered on the client only: startListening uses Math.random for ids, which breaks prerendering. */
function registerListeners(listener: Listener) {
  // Persist to localStorage, debounced. Skipped until hydration so defaults never overwrite saved data.
  const stopPersist = listener.startListening({
    predicate: (_action, curr, prev) => curr.app.hydrated && curr !== prev,
    effect: async (_action, api) => {
      api.cancelActiveListeners()
      await api.delay(250)
      saveState(toPersisted(api.getState()))
    },
  })

  // Keep today's net worth snapshot in sync with any change to holdings, prices, or valuation settings.
  const stopSnapshot = listener.startListening({
    predicate: (action, curr, prev) =>
      curr.app.hydrated &&
      !recordSnapshot.match(action) &&
      (curr.app !== prev.app ||
        curr.assets !== prev.assets ||
        curr.prices.gold !== prev.prices.gold ||
        curr.prices.crypto !== prev.prices.crypto ||
        curr.prices.usdIdr !== prev.prices.usdIdr ||
        curr.prices.manual !== prev.prices.manual ||
        curr.settings.goldValuation !== prev.settings.goldValuation),
    effect: (_action, api) => {
      const s = api.getState()
      const date = todayKey()
      const existing = s.history.snapshots.find((x) => x.date === date)
      if (!s.assets.items.length && !existing) return
      const t = computeTotals(s.assets.items, s.prices, s.settings)
      const byAsset = Object.fromEntries(s.assets.items.map((a) => [a.id, Math.round(shownValue(a, valueAsset(a, s.prices, s.settings)))]))
      // Transfers keep the totals equal but move value between assets, so compare per-asset values too.
      if (existing && existing.netWorth === t.netWorth && existing.assets === t.assets && JSON.stringify(existing.byAsset) === JSON.stringify(byAsset)) return
      api.dispatch(
        recordSnapshot({ date, assets: t.assets, liabilities: t.liabilities, netWorth: t.netWorth, byAsset, updatedAt: Date.now() }),
      )
    },
  })

  // Sync on load and right after sync is turned on or linked.
  const stopSyncStart = listener.startListening({
    predicate: (action, curr, prev) =>
      !!curr.sync.key && curr.app.hydrated && (curr.app !== prev.app || curr.sync.key !== prev.sync.key),
    effect: (_action, api) => void api.dispatch(runSync()),
  })

  // Push local edits a few seconds after they stop. Merges from the server don't count as edits.
  const stopSyncPush = listener.startListening({
    predicate: (action, curr, prev) =>
      !!curr.sync.key &&
      curr.app.hydrated &&
      !applyMerged.match(action) &&
      (curr.assets !== prev.assets ||
        curr.transactions !== prev.transactions ||
        curr.recurring !== prev.recurring ||
        curr.goals !== prev.goals ||
        curr.history !== prev.history ||
        curr.prices.updatedAt !== prev.prices.updatedAt ||
        curr.settings.updatedAt !== prev.settings.updatedAt ||
        curr.sync.tombstones !== prev.sync.tombstones),
    effect: async (_action, api) => {
      api.cancelActiveListeners()
      await api.delay(2500)
      // condition() only resolves on a future action, so check the current state first.
      if (api.getState().sync.status === "syncing") await api.condition((_a, s) => s.sync.status !== "syncing")
      await api.dispatch(runSync())
    },
  })

  return () => {
    stopPersist()
    stopSnapshot()
    stopSyncStart()
    stopSyncPush()
  }
}

export function makeStore() {
  const listener = createListenerMiddleware<RootState>()
  const store = configureStore({
    reducer: rootReducer,
    middleware: (gdm) => gdm().prepend(listener.middleware),
  })
  return Object.assign(store, { startListeners: () => registerListeners(listener) })
}

export type AppStore = ReturnType<typeof makeStore>
export type AppDispatch = AppStore["dispatch"]
export type AppThunk<R = void> = ThunkAction<R, RootState, unknown, Action>
