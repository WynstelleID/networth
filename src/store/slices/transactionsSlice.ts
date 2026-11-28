import { createSlice, type PayloadAction } from "@reduxjs/toolkit"
import type { Transaction } from "@/lib/types"
import { applyMerged, hydrate, resetAll } from "../actions"
import { adjustBalance } from "./assetsSlice"
import type { AppThunk } from "../index"

export interface TransactionsState {
  items: Transaction[]
}

export const initialTransactionsState: TransactionsState = { items: [] }

const transactionsSlice = createSlice({
  name: "transactions",
  initialState: initialTransactionsState,
  reducers: {
    upsertTransaction(state, action: PayloadAction<Transaction>) {
      const tx = { ...action.payload, updatedAt: Date.now() }
      const i = state.items.findIndex((t) => t.id === tx.id)
      if (i === -1) state.items.push(tx)
      else state.items[i] = tx
    },
    deleteTransaction(state, action: PayloadAction<string>) {
      state.items = state.items.filter((t) => t.id !== action.payload)
    },
  },
  extraReducers: (b) => {
    b.addCase(hydrate, (state, { payload }) => ({ ...initialTransactionsState, ...payload?.transactions }))
    b.addCase(resetAll, () => initialTransactionsState)
    b.addCase(applyMerged, (state, { payload }) => {
      state.items = payload.transactions
    })
  },
})

export const { upsertTransaction, deleteTransaction } = transactionsSlice.actions

/** Income adds to a balance; expense subtracts. On a credit card the sign flips: spending raises usage. */
const applyEffect =
  (tx: Transaction, direction: 1 | -1): AppThunk =>
  (dispatch) => {
    if (!tx.affectsBalance || !tx.accountId) return
    const sign = tx.type === "income" ? 1 : -1
    const fieldSign = tx.accountField === "credit" ? -1 : 1
    dispatch(adjustBalance({ id: tx.accountId, field: tx.accountField, delta: tx.amount * sign * fieldSign * direction }))
  }

export const saveTransaction =
  (tx: Transaction): AppThunk =>
  (dispatch, getState) => {
    const prev = getState().transactions.items.find((t) => t.id === tx.id)
    if (prev) dispatch(applyEffect(prev, -1))
    dispatch(upsertTransaction(tx))
    dispatch(applyEffect(tx, 1))
  }

export const removeTransaction =
  (id: string): AppThunk =>
  (dispatch, getState) => {
    const prev = getState().transactions.items.find((t) => t.id === id)
    if (!prev) return
    dispatch(applyEffect(prev, -1))
    dispatch(deleteTransaction(id))
  }

export default transactionsSlice.reducer
