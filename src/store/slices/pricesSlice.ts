import { createAsyncThunk, createSlice, type PayloadAction } from "@reduxjs/toolkit"
import { DEFAULT_COINS } from "@/lib/categories"
import type { CoinQuote, GoldBrand, GoldQuote } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"
import type { RootState } from "../index"

export const PRICE_TTL_MS = 86_400_000

export type GoldQuotes = Partial<Record<Exclude<GoldBrand, "other">, GoldQuote>>

export interface PricesState {
  gold: GoldQuotes
  goldUpdated: number | null
  crypto: Record<string, CoinQuote>
  cryptoUpdated: number | null
  usdIdr: number | null
  /** IDR per unit of foreign currencies (USD, SGD, …). */
  fx: Record<string, number>
  /** Last stock prices by Yahoo symbol (BBCA.JK in IDR, VOO in USD, ^JKSE = IHSG). */
  stocks: Record<string, number>
  trackedCoins: string[]
  manual: {
    gold: Partial<Record<GoldBrand, number>>
    usdIdr?: number
  }
  lastUpdated: number | null
  /** Last change of any kind (fetch, manual price, tracked coins). Used to pick the newer copy when syncing. */
  updatedAt: number | null
  status: "idle" | "loading" | "error"
  error: string | null
}

export const initialPricesState: PricesState = {
  gold: {},
  goldUpdated: null,
  crypto: {},
  cryptoUpdated: null,
  usdIdr: null,
  fx: {},
  stocks: {},
  trackedCoins: DEFAULT_COINS,
  manual: { gold: {} },
  lastUpdated: null,
  updatedAt: null,
  status: "idle",
  error: null,
}

interface FetchResult {
  gold: GoldQuotes | null
  crypto: Record<string, CoinQuote> | null
  usdIdr: number | null
  fx: Record<string, number> | null
  stocks: Record<string, number> | null
  errors: string[]
  at: number
}

export const fetchPrices = createAsyncThunk<FetchResult, { force?: boolean } | void, { state: RootState }>(
  "prices/fetch",
  async (_arg, { getState }) => {
    const state = getState()
    const coins = new Set(state.prices.trackedCoins)
    for (const a of state.assets.items) if (a.category === "crypto" && a.coinId) coins.add(a.coinId)
    const force = _arg && _arg.force ? "?refresh=1" : ""
    const symbols = new Set(["^JKSE"])
    for (const a of state.assets.items) {
      if (a.category === "idx" && a.ticker) symbols.add(`${a.ticker.toUpperCase()}.JK`)
      if (a.category === "us" && a.ticker) symbols.add(a.ticker.toUpperCase())
    }
    const stockRes = await fetch(`/api/stocks?symbols=${encodeURIComponent([...symbols].join(","))}`)
      .then(async (r) => (r.ok ? ((await r.json()) as { prices: Record<string, { price: number }> }).prices : null))
      .catch(() => null)
    const stocks = stockRes ? Object.fromEntries(Object.entries(stockRes).map(([k, v]) => [k, v.price])) : null
    const [goldRes, cryptoRes] = await Promise.allSettled([
      fetch(`/api/gold${force}`).then(async (r) => {
        if (!r.ok) throw new Error(`Gold API ${r.status}`)
        return (await r.json()) as { prices: GoldQuotes }
      }),
      fetch(`/api/crypto?ids=${[...coins].join(",")}`).then(async (r) => {
        if (!r.ok) throw new Error(`Crypto API ${r.status}`)
        return (await r.json()) as { prices: Record<string, CoinQuote>; usdIdr: number | null; fx?: Record<string, number> }
      }),
    ])
    const errors: string[] = []
    if (goldRes.status === "rejected") errors.push(String(goldRes.reason?.message ?? "Gold price unavailable"))
    if (cryptoRes.status === "rejected") errors.push(String(cryptoRes.reason?.message ?? "Crypto price unavailable"))
    if (errors.length === 2) throw new Error(errors.join(" · "))
    return {
      gold: goldRes.status === "fulfilled" ? goldRes.value.prices : null,
      crypto: cryptoRes.status === "fulfilled" ? cryptoRes.value.prices : null,
      usdIdr: cryptoRes.status === "fulfilled" ? cryptoRes.value.usdIdr : null,
      fx: cryptoRes.status === "fulfilled" ? (cryptoRes.value.fx ?? null) : null,
      stocks,
      errors,
      at: Date.now(),
    }
  },
  {
    condition: (arg, { getState }) => {
      const { prices } = getState()
      if (prices.status === "loading") return false
      if (arg && arg.force) return true
      // Also fetch right away if exchange rates are missing (saved by an older version).
      if (!prices.fx || !Object.keys(prices.fx).length) return true
      return !prices.lastUpdated || Date.now() - prices.lastUpdated >= PRICE_TTL_MS
    },
  },
)

const pricesSlice = createSlice({
  name: "prices",
  initialState: initialPricesState,
  reducers: {
    setManualGold(state, action: PayloadAction<{ brand: GoldBrand; value?: number }>) {
      const { brand, value } = action.payload
      if (value && value > 0) state.manual.gold[brand] = value
      else delete state.manual.gold[brand]
      state.updatedAt = Date.now()
    },
    setManualUsdIdr(state, action: PayloadAction<number | undefined>) {
      state.manual.usdIdr = action.payload && action.payload > 0 ? action.payload : undefined
      state.updatedAt = Date.now()
    },
    addTrackedCoin(state, action: PayloadAction<string>) {
      const id = action.payload.trim().toLowerCase()
      if (id && !state.trackedCoins.includes(id)) state.trackedCoins.push(id)
      state.updatedAt = Date.now()
    },
    removeTrackedCoin(state, action: PayloadAction<string>) {
      state.trackedCoins = state.trackedCoins.filter((c) => c !== action.payload)
      state.updatedAt = Date.now()
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => {
      const p = payload?.prices
      return {
        ...initialPricesState,
        ...p,
        manual: { ...initialPricesState.manual, ...p?.manual, gold: { ...p?.manual?.gold } },
        status: "idle",
        error: null,
      }
    })
    b.addCase(resetAll, () => initialPricesState)
    b.addCase(applyMerged, (state, { payload }) => ({ ...payload.prices, status: state.status, error: state.error }))
    b.addCase(fetchPrices.pending, (state) => {
      state.status = "loading"
      state.error = null
    })
    b.addCase(fetchPrices.fulfilled, (state, { payload }) => {
      if (payload.gold && Object.keys(payload.gold).length) {
        state.gold = { ...state.gold, ...payload.gold }
        state.goldUpdated = payload.at
      }
      if (payload.crypto && Object.keys(payload.crypto).length) {
        state.crypto = { ...state.crypto, ...payload.crypto }
        state.cryptoUpdated = payload.at
      }
      if (payload.usdIdr) state.usdIdr = payload.usdIdr
      if (payload.fx && Object.keys(payload.fx).length) state.fx = { ...state.fx, ...payload.fx }
      if (payload.stocks && Object.keys(payload.stocks).length) state.stocks = { ...state.stocks, ...payload.stocks }
      state.lastUpdated = payload.at
      state.updatedAt = payload.at
      state.status = payload.errors.length ? "error" : "idle"
      state.error = payload.errors.length ? payload.errors.join(" · ") : null
    })
    b.addCase(fetchPrices.rejected, (state, { error }) => {
      state.status = "error"
      state.error = error.message ?? "Prices unavailable"
    })
  },
})

export const { setManualGold, setManualUsdIdr, addTrackedCoin, removeTrackedCoin } = pricesSlice.actions
export default pricesSlice.reducer
